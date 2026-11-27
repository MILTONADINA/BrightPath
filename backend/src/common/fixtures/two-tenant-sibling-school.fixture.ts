/**
 * Feature 26 FR-005 / US-26.4 / US-26.7 / US-26.8 test fixture
 * (BP-BLUEPRINT-0011-001): two tenants, each a group root with two sibling
 * leaf schools (ADR-006), each school holding two resources.
 *
 * Identifiers deliberately COLLIDE across the other two dimensions: both
 * tenants use the same school keys and both schools use the same resource
 * keys. Each scope predicate is therefore the ONLY discriminator for its
 * dimension, so a query missing any one predicate (tenant, school or
 * resource) observably widens — it discloses or affects a sibling-school or
 * cross-tenant row. Production UUIDs rarely collide, which is exactly why a
 * missing predicate passes ordinary single-tenant tests; this fixture makes
 * the omission detectable.
 *
 * Backend Prisma runs as service_role and bypasses RLS, so detection must
 * happen here, at the query shape, never by relying on RLS.
 *
 * The in-memory evaluator supports only the conjunctive equality subset that
 * scope-predicate.policy.ts accepts as proof of scope (field equality,
 * `{ equals }` and `AND`). Anything else is rejected rather than guessed.
 */

export const TENANT_A = 'tenant-a';
export const TENANT_B = 'tenant-b';
/** Sibling leaf schools; the same keys exist under both tenants on purpose. */
export const SCHOOL_1 = 'school-1';
export const SCHOOL_2 = 'school-2';
/** Resources; the same keys exist in every school on purpose. */
export const RESOURCE_X = 'resource-x';
export const RESOURCE_Y = 'resource-y';

export interface ScopedFixtureRow {
  tenant_id: string;
  organization_id: string;
  resource_id: string;
  /** Unique row identity, used only to report which rows a query touched. */
  row_key: string;
  value: string;
}

/** The server-derived scope of the authorized actor in the fixture. */
export const AUTHORIZED_SCOPE = Object.freeze({
  tenantId: TENANT_A,
  schoolId: SCHOOL_1,
  resourceId: RESOURCE_X,
});

export type FixtureActorKind =
  'AUTHORIZED' | 'FORBIDDEN' | 'REVOKED' | 'CROSS_TENANT';

export interface FixtureActor {
  kind: FixtureActorKind;
  principalId: string;
  tenantId: string;
  schoolId: string;
  /** True when the actor currently holds the capability under test. */
  holdsCapability: boolean;
  /** True when the actor's relationship/authority has been revoked. */
  revoked: boolean;
}

/**
 * Separately constructed actors (never derived from one another), as the
 * US-26.7 / US-26.8 acceptance scenarios require.
 */
export function buildFixtureActors(): Record<FixtureActorKind, FixtureActor> {
  return {
    AUTHORIZED: {
      kind: 'AUTHORIZED',
      principalId: 'principal-authorized',
      tenantId: TENANT_A,
      schoolId: SCHOOL_1,
      holdsCapability: true,
      revoked: false,
    },
    FORBIDDEN: {
      kind: 'FORBIDDEN',
      principalId: 'principal-forbidden',
      tenantId: TENANT_A,
      schoolId: SCHOOL_1,
      holdsCapability: false,
      revoked: false,
    },
    REVOKED: {
      kind: 'REVOKED',
      principalId: 'principal-revoked',
      tenantId: TENANT_A,
      schoolId: SCHOOL_1,
      holdsCapability: true,
      revoked: true,
    },
    CROSS_TENANT: {
      kind: 'CROSS_TENANT',
      principalId: 'principal-cross-tenant',
      tenantId: TENANT_B,
      schoolId: SCHOOL_1,
      holdsCapability: true,
      revoked: false,
    },
  };
}

/** Two application instances; correctness may not depend on either one. */
export const FIXTURE_INSTANCES = Object.freeze([
  'instance-a',
  'instance-b',
] as const);

/** 2 tenants x 2 sibling schools x 2 resources = 8 rows. */
export function buildTwoTenantSiblingSchoolRows(): ScopedFixtureRow[] {
  const rows: ScopedFixtureRow[] = [];
  for (const tenant of [TENANT_A, TENANT_B]) {
    for (const school of [SCHOOL_1, SCHOOL_2]) {
      for (const resource of [RESOURCE_X, RESOURCE_Y]) {
        rows.push({
          tenant_id: tenant,
          organization_id: school,
          resource_id: resource,
          row_key: `${tenant}/${school}/${resource}`,
          value: 'original',
        });
      }
    }
  }
  return rows;
}

/** The one row the authorized actor may read, count or write. */
export const AUTHORIZED_ROW_KEY = `${TENANT_A}/${SCHOOL_1}/${RESOURCE_X}`;

type Where = Record<string, unknown>;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return (
    typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    !(v instanceof Date)
  );
}

function fieldMatches(rowValue: unknown, filter: unknown): boolean {
  if (typeof filter === 'string' || typeof filter === 'number')
    return rowValue === filter;
  if (isPlainObject(filter)) {
    // Undefined keys are ignored, exactly as scope-predicate.policy.ts does.
    const keys = Object.keys(filter).filter((k) => filter[k] !== undefined);
    if (keys.length === 1 && keys[0] === 'equals')
      return rowValue === filter.equals;
  }
  throw new Error('Fixture evaluator supports only equality filters');
}

/** Evaluate the conjunctive-equality subset of a Prisma where clause. */
export function rowMatchesWhere(row: ScopedFixtureRow, where: Where): boolean {
  for (const [key, filter] of Object.entries(where)) {
    if (filter === undefined) continue;
    if (key === 'AND') {
      const parts = Array.isArray(filter) ? filter : [filter];
      if (!parts.every((p) => isPlainObject(p) && rowMatchesWhere(row, p)))
        return false;
      continue;
    }
    if (key === 'OR' || key === 'NOT') {
      throw new Error('Fixture evaluator does not evaluate OR/NOT');
    }
    if (!(key in row))
      throw new Error(`Fixture evaluator: unknown field ${key}`);
    if (!fieldMatches(Reflect.get(row, key), filter)) return false;
  }
  return true;
}

/** findMany over the fixture: the row keys a read would disclose. */
export function fixtureRead(
  rows: readonly ScopedFixtureRow[],
  where: Where,
): string[] {
  return rows.filter((r) => rowMatchesWhere(r, where)).map((r) => r.row_key);
}

/** count over the fixture. */
export function fixtureCount(
  rows: readonly ScopedFixtureRow[],
  where: Where,
): number {
  return rows.filter((r) => rowMatchesWhere(r, where)).length;
}

/** updateMany over a copy of the fixture: the row keys a write would affect. */
export function fixtureWrite(
  rows: readonly ScopedFixtureRow[],
  where: Where,
  data: { value: string },
): { affected: string[]; after: ScopedFixtureRow[] } {
  const after = rows.map((r) => ({ ...r }));
  const affected: string[] = [];
  for (const r of after) {
    if (rowMatchesWhere(r, where)) {
      r.value = data.value;
      affected.push(r.row_key);
    }
  }
  return { affected, after };
}

/** Row keys outside the authorized scope that a query touched. */
export function outOfScopeKeys(keys: readonly string[]): string[] {
  return keys.filter((k) => k !== AUTHORIZED_ROW_KEY);
}
