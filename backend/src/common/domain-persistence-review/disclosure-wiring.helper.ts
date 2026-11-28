/**
 * Feature 14 FR-003 (BP-BLUEPRINT-0031-AC-001) wiring: every caller-identified
 * read in the domain-persistence module projects a row only through
 * discloseInScope (tenant/school rows) or discloseCatalogueRow (closed
 * catalogue rows such as provisioning intents). A foreign UUID, a null scope
 * or a forged closed class gets the SAME opaque not-found as a missing row,
 * thrown before the projection runs, and the denial is counted by operation
 * id and scope class only (isolation-denial-counter.ts); nothing is logged.
 *
 * The caller still owns the tenant- and school-predicated query (service_role
 * bypasses RLS); this is the second, independent check before disclosure.
 */
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  CLOSED_CATALOGUE_CLASSES,
  type ScopeClass,
  type ScopedPrincipal,
  type ScopedRow,
} from '../graph-domain-persistence-policy-helper';
import {
  countIsolationDenial,
  type DomainPersistenceReadOperation,
} from './isolation-denial-counter';
import { discloseInScope } from './scoped-disclosure-helper';

/** The opaque answer: identical for a missing row and for every denial. */
export function opaqueNotFound(what: string): DomainException {
  return new DomainException(
    ErrorCode.PERSISTENCE_RESOURCE_NOT_FOUND,
    `${what} not found`,
  );
}

/**
 * Disclose a tenant- or school-scoped row, or count the denial. Returns the
 * projection, or null when the row is missing or outside scope; never throws.
 */
export function discloseOrCount<R extends ScopedRow, T>(
  operationId: DomainPersistenceReadOperation,
  principal: ScopedPrincipal,
  row: R | null | undefined,
  requiresSchool: boolean,
  project: (row: R) => T,
): T | null {
  const result = discloseInScope(principal, row, requiresSchool, project);
  if (result.disclosed) return result.value;
  // A missing row is not an isolation denial; only a present, refused row counts.
  if (row)
    countIsolationDenial(operationId, requiresSchool ? 'SCHOOL' : 'TENANT');
  return null;
}

/** Same as discloseOrCount, but a missing or refused row is the opaque not-found. */
export function requireDisclosed<R extends ScopedRow, T>(
  operationId: DomainPersistenceReadOperation,
  principal: ScopedPrincipal,
  row: R | null | undefined,
  requiresSchool: boolean,
  project: (row: R) => T,
  what: string,
): T {
  const value = discloseOrCount(
    operationId,
    principal,
    row,
    requiresSchool,
    project,
  );
  if (value === null) throw opaqueNotFound(what);
  return value;
}

/**
 * A control-plane principal: the closed catalogue classes it holds, derived
 * server-side from the route's capability, never from a request field.
 */
export interface CataloguePrincipal {
  catalogueClasses: readonly ScopeClass[];
}

/** A closed-catalogue row: its class is assigned by the server from the table. */
export interface CatalogueRow {
  /** Untrusted text; only a ScopeClass in catalogueClasses is admitted. */
  scopeClass: string | null | undefined;
}

/**
 * Disclose a closed-catalogue row (PROVISIONING, CONTROL_PLANE,
 * PLATFORM_CATALOGUE) only to a principal holding exactly that class. A row
 * whose class is null, not a closed class, or a class the principal does not
 * hold is the opaque not-found; omission is never a wildcard.
 */
export function discloseCatalogueRow<R extends CatalogueRow, T>(
  operationId: DomainPersistenceReadOperation,
  expectedClass: ScopeClass,
  principal: CataloguePrincipal,
  row: R | null | undefined,
  project: (row: R) => T,
  what: string,
): T {
  if (!row) throw opaqueNotFound(what);
  const cls = row.scopeClass;
  const allowed =
    !!cls &&
    cls === expectedClass &&
    CLOSED_CATALOGUE_CLASSES.includes(cls) &&
    principal.catalogueClasses.includes(cls);
  if (!allowed) {
    countIsolationDenial(operationId, expectedClass);
    throw opaqueNotFound(what);
  }
  return project(row);
}

/**
 * The ScopedPrincipal for an actor whose school was already verified by a
 * tenant-predicated query. A tenant-wide grant covers exactly the verified
 * school for this read; a school-scoped grant keeps its explicit schools.
 */
export function principalForVerifiedSchool(
  tenantId: string | null | undefined,
  scope: { tenantWide: boolean; organizationIds: readonly string[] },
  verifiedSchoolId: string,
): ScopedPrincipal {
  return {
    tenantId,
    organizationIds: scope.tenantWide
      ? [verifiedSchoolId]
      : scope.organizationIds,
  };
}
