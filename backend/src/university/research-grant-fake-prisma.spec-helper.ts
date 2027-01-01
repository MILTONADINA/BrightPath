import { fenceRaw } from './research-fence.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { randomUUID } from 'node:crypto';

/**
 * Feature 77 FR-024 test double: an in-memory Prisma that APPLIES the where
 * predicates the research grant code sends (equality, null, `in`, `gt`, `lte`,
 * `OR`, nested `is`), so a dropped or widened tenant, school or resource
 * predicate returns a row the real database would also return. Only the
 * tables and operations the grant paths use exist; anything else throws.
 */
type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !(value instanceof Date) &&
    !Array.isArray(value)
  );
}

const comparable = (v: unknown) => (v instanceof Date ? v.getTime() : v);

function matchValue(actual: unknown, expected: unknown): boolean {
  if (expected === null) return actual === null || actual === undefined;
  if (!isPlainObject(expected))
    return comparable(actual) === comparable(expected);
  if ('is' in expected)
    return isPlainObject(actual) && matches(actual, expected.is as Where);
  return Object.entries(expected).every(([op, operand]) => {
    const a = comparable(actual);
    const b = comparable(operand);
    if (op === 'in') return (operand as unknown[]).map(comparable).includes(a);
    if (actual === null || actual === undefined) return false;
    if (op === 'gt') return (a as number) > (b as number);
    if (op === 'lte') return (a as number) <= (b as number);
    throw new Error(`fake prisma: unsupported operator ${op}`);
  });
}

export function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (key === 'OR')
      return (expected as Where[]).some((branch) => matches(row, branch));
    return matchValue(row[key], expected);
  });
}

function table(rows: Row[]) {
  const find = (where?: Where) => rows.find((r) => matches(r, where));
  return {
    rows,
    findFirst: jest.fn(({ where }: { where?: Where } = {}) =>
      Promise.resolve(find(where) ?? null),
    ),
    findFirstOrThrow: jest.fn(({ where }: { where?: Where } = {}) => {
      const row = find(where);
      return row
        ? Promise.resolve(row)
        : Promise.reject(new Error('fake prisma: no row'));
    }),
    findMany: jest.fn(({ where }: { where?: Where } = {}) =>
      Promise.resolve(rows.filter((r) => matches(r, where))),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { id: randomUUID(), ...data };
      rows.push(row);
      return Promise.resolve(row);
    }),
    updateMany: jest.fn(({ where, data }: { where: Where; data: Row }) => {
      const hit = rows.filter((r) => matches(r, where));
      for (const r of hit) Object.assign(r, data);
      return Promise.resolve({ count: hit.length });
    }),
  };
}

export function fakeResearchPrisma() {
  const db = {
    research_projects: table([]),
    research_capability_grants: table([]),
    research_governance_decisions: table([]),
    research_data_grants: table([]),
    user_roles: table([]),
    students: table([]),
    staff: table([]),
    research_proposal_versions: table([]),
    ...auditFactsFake(),
    ...fenceRaw(),
    audit_logs: table([]),
    $transaction: jest.fn(),
  };
  db.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    Promise.resolve(fn(db)),
  );
  return db;
}

export type FakeResearchPrisma = ReturnType<typeof fakeResearchPrisma>;

/** A research project whose school is the programme's organization. */
export function projectRow(
  id: string,
  tenantId: string,
  organizationId: string,
) {
  return {
    id,
    tenant_id: tenantId,
    supervisor_id: 'staff-sup',
    proposal_version: 1,
    student_program_enrollments: {
      tenant_id: tenantId,
      student_id: 'student-1',
      program_id: 'prog-1',
      programs: { tenant_id: tenantId, organization_id: organizationId },
    },
  };
}

/** A current research.grant.issue capability grant. */
export function issueCapability(
  tenantId: string,
  organizationId: string,
  userId: string,
) {
  return {
    id: randomUUID(),
    tenant_id: tenantId,
    organization_id: organizationId,
    user_id: userId,
    capability: 'research.grant.issue',
    valid_from: new Date(0),
    valid_to: null,
    revoked_at: null,
  };
}

/**
 * A stored research data grant with every FR-024 lifetime column. Every grant
 * expires (FR-024), so the default valid_to is one day after the call.
 */
export function dataGrantRow(over: Row & { tenant_id: string }) {
  return {
    id: randomUUID(),
    organization_id: 'org-a',
    project_id: 'proj-1',
    holder_user_id: 'user-holder',
    purpose: 'participant_data',
    active: true,
    granted_by: 'user-issuer',
    granted_at: new Date(0),
    intent_id: randomUUID(),
    valid_to: new Date(Date.now() + 86_400_000) as Date | null,
    revoked_at: null,
    revoked_by: null,
    revoke_intent_id: null,
    ...over,
  };
}
