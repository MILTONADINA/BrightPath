/**
 * Feature 26 FR-005 (BP-BLUEPRINT-0011-001).
 *
 * Backend Prisma connects as service_role and BYPASSES RLS, so RLS can never
 * repair an unscoped backend query. Every tenant-, school- or
 * resource-scoped read, count and write must explicitly predicate EVERY
 * applicable scope with the server-derived value. This policy inspects the
 * Prisma where/data clause before it runs and refuses on any missing,
 * mismatched or non-conjunctive scope predicate.
 *
 * What counts as proof of a scope predicate (deny by default otherwise):
 *   - a top-level field equality: `{ tenant_id: 't' }` or `{ tenant_id: { equals: 't' } }`
 *   - the same inside a top-level `AND` (object or array), which is conjunctive
 * A predicate inside OR / NOT, a relation filter, `in`, `contains`, `not` or
 * any other operator does NOT prove scope: each can widen the row set.
 *
 * An operation that declares no scope contract is a global query and must be
 * registered in the closed FR-006 catalogue (global-query-catalogue.ts).
 */
import { DomainException, ErrorCode } from '../errors';
import {
  GLOBAL_QUERY_CATALOGUE,
  GlobalQueryCatalogue,
  GlobalQueryClass,
} from './global-query-catalogue';

export type ScopedOperationKind = 'READ' | 'COUNT' | 'WRITE';
export type ScopeDimension = 'TENANT' | 'SCHOOL' | 'RESOURCE';

/**
 * Which scope dimensions apply to an operation, and the column carrying each.
 * Tenant always applies to a scoped operation. School applies to every
 * school-scoped table (BrightPath leaf school = `organization_id`, ADR-006).
 * Resource applies when the operation targets one resource (e.g. one
 * student's records); a bounded list read declares none.
 */
export interface ScopeContract {
  operationId: string;
  tenantField: string;
  /** Null only for a tenant-wide (group-root) table with no school column. */
  schoolField: string | null;
  /** Null when the operation is not resource-targeted. */
  resourceField: string | null;
}

/** Server-derived scope values (never from the caller's request body). */
export interface ExpectedScope {
  tenantId: string;
  schoolId: string | null;
  resourceId: string | null;
}

export interface ScopedOperation {
  kind: ScopedOperationKind;
  /** Prisma where clause (read/count/update/delete). Absent only for create. */
  where?: Record<string, unknown>;
  /** Prisma data clause (create/update). */
  data?: Record<string, unknown>;
}

export type ScopeDefectReason =
  | 'PREDICATE_MISSING'
  | 'PREDICATE_MISMATCH'
  | 'PREDICATE_NOT_EQUALITY'
  | 'SCOPE_REASSIGNED'
  | 'EXPECTED_SCOPE_MISSING'
  | 'WHERE_MISSING';

export interface ScopeDefect {
  dimension: ScopeDimension;
  reason: ScopeDefectReason;
}

/** Default BrightPath scope contract (tenant + leaf school + resource). */
export const defaultScopeContract = (
  operationId: string,
  resourceField: string | null,
): ScopeContract => ({
  operationId,
  tenantField: 'tenant_id',
  schoolField: 'organization_id',
  resourceField,
});

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return (
    typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    !(v instanceof Date)
  );
}

type Found =
  | { kind: 'ABSENT' }
  | { kind: 'EQUALS'; value: unknown }
  | { kind: 'NON_EQUALITY' };

/** Read one field's equality value from a filter value. */
function equalityOf(filter: unknown): Found {
  if (typeof filter === 'string' || typeof filter === 'number') {
    return { kind: 'EQUALS', value: filter };
  }
  if (isPlainObject(filter)) {
    const keys = Object.keys(filter).filter((k) => filter[k] !== undefined);
    if (keys.length === 1 && keys[0] === 'equals') {
      const v = filter.equals;
      if (typeof v === 'string' || typeof v === 'number')
        return { kind: 'EQUALS', value: v };
    }
  }
  return { kind: 'NON_EQUALITY' };
}

/**
 * Collect every conjunctive equality for `field` in `where`: the top level
 * and nested top-level AND groups. OR / NOT branches are never descended.
 */
function conjunctiveEqualities(
  where: Record<string, unknown>,
  field: string,
): Found[] {
  const out: Found[] = [];
  if (
    Object.prototype.hasOwnProperty.call(where, field) &&
    where[field] !== undefined
  ) {
    out.push(equalityOf(where[field]));
  }
  const and = where.AND;
  if (and !== undefined) {
    const parts = Array.isArray(and) ? and : [and];
    for (const p of parts) {
      if (isPlainObject(p)) out.push(...conjunctiveEqualities(p, field));
    }
  }
  return out;
}

function checkWherePredicate(
  where: Record<string, unknown>,
  dimension: ScopeDimension,
  field: string,
  expected: string,
): ScopeDefect | null {
  const found = conjunctiveEqualities(where, field);
  if (found.length === 0) return { dimension, reason: 'PREDICATE_MISSING' };
  for (const f of found) {
    if (f.kind === 'NON_EQUALITY')
      return { dimension, reason: 'PREDICATE_NOT_EQUALITY' };
    if (f.kind === 'EQUALS' && f.value !== expected) {
      return { dimension, reason: 'PREDICATE_MISMATCH' };
    }
  }
  return null;
}

function applicableDimensions(
  contract: ScopeContract,
): { dimension: ScopeDimension; field: string; key: keyof ExpectedScope }[] {
  const dims: {
    dimension: ScopeDimension;
    field: string;
    key: keyof ExpectedScope;
  }[] = [{ dimension: 'TENANT', field: contract.tenantField, key: 'tenantId' }];
  if (contract.schoolField) {
    dims.push({
      dimension: 'SCHOOL',
      field: contract.schoolField,
      key: 'schoolId',
    });
  }
  if (contract.resourceField) {
    dims.push({
      dimension: 'RESOURCE',
      field: contract.resourceField,
      key: 'resourceId',
    });
  }
  return dims;
}

/**
 * Return every scope defect of `op` under `contract`; empty means every
 * applicable scope is explicitly and exactly predicated.
 */
export function scopePredicateDefects(
  contract: ScopeContract,
  expected: ExpectedScope,
  op: ScopedOperation,
): ScopeDefect[] {
  const defects: ScopeDefect[] = [];
  const isCreate = op.kind === 'WRITE' && op.where === undefined;
  if (!isCreate && !isPlainObject(op.where)) {
    return applicableDimensions(contract).map((d) => ({
      dimension: d.dimension,
      reason: 'WHERE_MISSING' as const,
    }));
  }
  for (const d of applicableDimensions(contract)) {
    const value = expected[d.key];
    if (typeof value !== 'string' || value.trim() === '') {
      defects.push({
        dimension: d.dimension,
        reason: 'EXPECTED_SCOPE_MISSING',
      });
      continue;
    }
    if (isCreate) {
      // A create carries its scope in data; it must equal the derived value.
      const f =
        isPlainObject(op.data) && op.data[d.field] !== undefined
          ? equalityOf(op.data[d.field])
          : ({ kind: 'ABSENT' } as Found);
      if (f.kind === 'ABSENT')
        defects.push({ dimension: d.dimension, reason: 'PREDICATE_MISSING' });
      else if (f.kind !== 'EQUALS' || f.value !== value) {
        defects.push({ dimension: d.dimension, reason: 'PREDICATE_MISMATCH' });
      }
      continue;
    }
    const w = checkWherePredicate(
      op.where as Record<string, unknown>,
      d.dimension,
      d.field,
      value,
    );
    if (w) defects.push(w);
    // An update may never move a row to another scope.
    if (
      op.kind === 'WRITE' &&
      isPlainObject(op.data) &&
      op.data[d.field] !== undefined
    ) {
      const f = equalityOf(op.data[d.field]);
      if (f.kind !== 'EQUALS' || f.value !== value) {
        defects.push({ dimension: d.dimension, reason: 'SCOPE_REASSIGNED' });
      }
    }
  }
  return defects;
}

/**
 * Refuse a scoped operation that does not predicate every applicable scope.
 * The error carries no tenant, school or resource identifier (denials must
 * not leak protected identifiers); the closed defect list is returned to the
 * caller's metrics path as reason classes only.
 */
export function assertScopePredicates(
  contract: ScopeContract,
  expected: ExpectedScope,
  op: ScopedOperation,
): void {
  const defects = scopePredicateDefects(contract, expected, op);
  if (defects.length > 0) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'Scoped query refused: an applicable scope predicate is missing or mismatched',
      { reasonClasses: defects.map((d) => `${d.dimension}:${d.reason}`) },
    );
  }
}

/**
 * Single entry point for a backend data access: a scoped operation must
 * satisfy its contract; an operation without a scope contract is a global
 * query and refuses unless the closed FR-006 catalogue classifies it.
 */
export function assertScopedOrClassified(
  operationId: string,
  contract: ScopeContract | null,
  expected: ExpectedScope | null,
  op: ScopedOperation,
  catalogue: GlobalQueryCatalogue = GLOBAL_QUERY_CATALOGUE,
  expectedClass?: GlobalQueryClass,
): void {
  if (contract === null) {
    catalogue.assertClassified(operationId, expectedClass);
    return;
  }
  if (contract.operationId !== operationId || expected === null) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'Scoped query refused: scope contract does not match the operation',
    );
  }
  assertScopePredicates(contract, expected, op);
}
