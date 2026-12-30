/**
 * Test-only in-memory Prisma stand-in for the feature 62 authority specs
 * (FR-009/010/011/013/014, US-62.5). It implements just the query shapes the
 * authority services use, applying every `where` predicate literally, so a
 * missing tenant or leaf predicate in the service shows up as a leaked row.
 */
import { randomUUID } from 'node:crypto';
import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  adoptCarriedSnapshot,
  carrySnapshot,
} from '../auth/request-authorization-snapshot.helper';
import { overrideAdmittedMerchantProvidersForTest } from '../common/capabilities/institution-model-authority.capabilities';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** The delegate arguments the authority services send. */
interface Args {
  where?: Where;
  orderBy?: { id?: string };
  distinct?: string[];
  take?: number;
  select?: Record<string, boolean>;
}

/** Range predicates compare strings, numbers or dates. */
const rangeKey = (value: unknown) => value as string | number | Date;

function matchValue(value: unknown, cond: unknown): boolean {
  if (cond === null) return value === null || value === undefined;
  if (cond instanceof Date)
    return value instanceof Date && value.getTime() === cond.getTime();
  if (typeof cond === 'object' && !Array.isArray(cond)) {
    if ('is' in cond)
      return Boolean(value) && matches(value as Row, cond.is as Where);
    if ('has' in cond) return (value as unknown[]).includes(cond.has);
    if ('isEmpty' in cond)
      return ((value as unknown[]).length === 0) === cond.isEmpty;
    if (
      'not' in cond &&
      !(cond.not === null
        ? value !== null && value !== undefined
        : value !== cond.not)
    )
      return false;
    if ('in' in cond && !(cond.in as unknown[]).includes(value)) return false;
    if (
      'gt' in cond &&
      !(
        value !== null &&
        value !== undefined &&
        rangeKey(value) > rangeKey(cond.gt)
      )
    )
      return false;
    if (
      'lt' in cond &&
      !(
        value !== null &&
        value !== undefined &&
        rangeKey(value) < rangeKey(cond.lt)
      )
    )
      return false;
    if (
      'lte' in cond &&
      !(
        value !== null &&
        value !== undefined &&
        rangeKey(value) <= rangeKey(cond.lte)
      )
    )
      return false;
    return true;
  }
  return value === cond;
}

export function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    if (key === 'NOT') return !matches(row, cond as Where);
    return matchValue(row[key], cond);
  });
}

function pick(row: Row, select?: Record<string, boolean>): Row {
  if (!select) return { ...row };
  return Object.fromEntries(
    Object.keys(select)
      .filter((k) => select[k])
      .map((k) => [k, row[k] ?? null]),
  );
}

function table(rows: Row[], defaults: () => Row = () => ({})) {
  const ordered = (args?: Args) => {
    let out = rows.filter((r) => matches(r, args?.where));
    if (args?.orderBy?.id === 'asc')
      out = [...out].sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1));
    const distinct = args?.distinct;
    if (distinct) {
      const seen = new Set<string>();
      out = out.filter((r) => {
        const key = distinct.map((k) => String(r[k])).join('|');
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    return typeof args?.take === 'number' ? out.slice(0, args.take) : out;
  };
  return {
    rows,
    findFirst: jest.fn((args?: Args) => {
      const row = ordered({ ...args, take: 1 })[0];
      return Promise.resolve(row ? pick(row, args?.select) : null);
    }),
    findMany: jest.fn((args?: Args) =>
      Promise.resolve(ordered(args).map((r) => pick(r, args?.select))),
    ),
    count: jest.fn((args?: Args) =>
      Promise.resolve(rows.filter((r) => matches(r, args?.where)).length),
    ),
    create: jest.fn((args: Args & { data: Row }) => {
      const row = {
        id: randomUUID(),
        created_at: new Date(),
        ...defaults(),
        ...args.data,
      };
      rows.push(row);
      return Promise.resolve(pick(row, args?.select));
    }),
    createMany: jest.fn((args: { data: Row[] }) => {
      for (const data of args.data)
        rows.push({
          id: randomUUID(),
          created_at: new Date(),
          ...defaults(),
          ...data,
        });
      return Promise.resolve({ count: args.data.length });
    }),
    updateMany: jest.fn((args: { where?: Where; data: Row }) => {
      const hit = rows.filter((r) => matches(r, args.where));
      for (const r of hit) Object.assign(r, args.data);
      return Promise.resolve({ count: hit.length });
    }),
  };
}

export const TENANT = '00000000-0000-4000-8000-000000000001';
export const OTHER_TENANT = '00000000-0000-4000-8000-000000000002';
export const GROUP_ROOT = '00000000-0000-4000-8000-0000000000a0';
export const LEAF_A = '00000000-0000-4000-8000-0000000000a1';
export const LEAF_B = '00000000-0000-4000-8000-0000000000b1';
export const LEAF_C = '00000000-0000-4000-8000-0000000000c1';
export const FOREIGN_LEAF = '00000000-0000-4000-8000-0000000000f1';

export function createAuthorityPrisma() {
  const organizations = table(
    [
      { id: GROUP_ROOT, tenant_id: TENANT, name: 'Group', type: 'group' },
      { id: LEAF_A, tenant_id: TENANT, name: 'School A', type: 'school' },
      { id: LEAF_B, tenant_id: TENANT, name: 'School B', type: 'school' },
      { id: LEAF_C, tenant_id: TENANT, name: 'School C', type: 'school' },
      {
        id: FOREIGN_LEAF,
        tenant_id: OTHER_TENANT,
        name: 'Foreign',
        type: 'school',
      },
    ].map((row) => ({
      ...row,
      is_active: true,
      archived_at: null,
      parent_organization_id: null,
      schools: { tenant_id: row.tenant_id, is_active: true },
    })),
  );
  const tables = {
    organizations,
    user_roles: table([]),
    profiles: table([]),
    access_grants: table([]),
    access_grant_revocations: table([]),
    staff: table([]),
    staff_leaf_assignments: table([], () => ({
      effective_to: null,
      revoked_at: null,
      revoked_by: null,
      revocation_reason: null,
      revocation_intent_id: null,
    })),
    communication_compositions: table([]),
    communication_audience_snapshots: table([], () => ({
      denial_reason: null,
      sandbox_receipt_ref: null,
      dispatch_intent_id: null,
      dispatched_by: null,
      dispatched_at: null,
    })),
    merchant_bindings: table([], () => ({
      approved_by: null,
      approved_at: null,
      effective_from: null,
      effective_to: null,
      revoked_at: null,
      revoked_by: null,
      revocation_reason: null,
      approval_intent_id: null,
      revocation_intent_id: null,
      owner_verification_ref: null,
    })),
    institution_message_consents: table([]),
    audit_logs: table([]),
    invoices: { groupBy: jest.fn(() => Promise.resolve([])) },
  };
  // The transaction client is the same object, $transaction included.
  return Object.assign(tables, {
    $transaction: jest.fn((fn: (tx: typeof tables) => unknown) =>
      Promise.resolve(fn(tables)),
    ),
  });
}

export type AuthorityPrisma = ReturnType<typeof createAuthorityPrisma>;

/**
 * Test shorthand: which capabilities the school administrator has granted to
 * the people a spec calls by a label. The label admits nothing: grantRole
 * stores real grant rows from this table and the real reader decides on them.
 */
let grantsByLabel: Readonly<Record<string, readonly string[]>> = {};

export function overrideInstitutionAuthorityForTest(
  grants: Readonly<Record<string, readonly string[]>>,
  admittedProviderOperations: readonly string[] = [],
): () => void {
  grantsByLabel = grants;
  const restore = overrideAdmittedMerchantProvidersForTest(
    admittedProviderOperations,
  );
  return () => {
    grantsByLabel = {};
    restore();
  };
}

export function grantRole(
  prisma: AuthorityPrisma,
  userId: string,
  organizationId: string | null,
  role: string,
  tenantId = TENANT,
) {
  prisma.user_roles.rows.push({
    id: randomUUID(),
    user_id: userId,
    tenant_id: tenantId,
    organization_id: organizationId,
    role,
  });
  if (organizationId === null) return;
  const capabilities = Object.entries(grantsByLabel)
    .filter(([, labels]) => labels.includes(role))
    .map(([capability]) => capability);
  grantNamed(prisma, userId, organizationId, capabilities, {}, tenantId);
}

/**
 * What the school administrator's grant routes store: a staff role grant that
 * makes the person a member of the school, and one named capability grant per
 * capability. The real reader decides over these rows.
 */
export function grantNamed(
  prisma: AuthorityPrisma,
  userId: string,
  organizationId: string,
  capabilities: readonly string[],
  overrides: Row = {},
  tenantId = TENANT,
) {
  if (!prisma.profiles.rows.some((row) => row.id === userId))
    prisma.profiles.rows.push({
      id: userId,
      tenant_id: tenantId,
      status: 'active',
      archived_at: null,
    });
  const grant = (extra: Row) => ({
    id: randomUUID(),
    tenant_id: tenantId,
    organization_id: organizationId,
    scope_kind: 'SCHOOL',
    principal_id: userId,
    role: null,
    operations: [],
    purposes: [],
    mfa_condition: 'NONE',
    delegable: false,
    status: 'ACTIVE',
    effective_from: new Date('2000-01-01'),
    effective_to: null,
    ...extra,
  });
  prisma.access_grants.rows.push(grant({ role: 'teacher' }));
  for (const capability of capabilities)
    prisma.access_grants.rows.push(
      grant({ operations: [capability], ...overrides }),
    );
}

/** A signed-in request whose session proved a second factor. */
export function provenRequest(userId: string, tenantId = TENANT) {
  const req = { user: { sub: userId, tenant_id: tenantId } };
  carrySnapshot(req.user, {
    kind: 'request',
    subjectId: userId,
    principalTenantId: tenantId,
    roleRows: [],
    profile: { status: 'active' },
    tenant: { inactive: false },
    mfa: { sessionProven: true },
  } as never);
  adoptCarriedSnapshot(req);
  return req;
}

export function assignment(prisma: AuthorityPrisma, row: Row) {
  prisma.staff_leaf_assignments.rows.push({
    id: randomUUID(),
    tenant_id: TENANT,
    effective_to: null,
    revoked_at: null,
    revoked_by: null,
    revocation_reason: null,
    revocation_intent_id: null,
    intent_id: randomUUID(),
    intent_digest: 'x',
    created_by: randomUUID(),
    created_at: new Date(),
    ...row,
  });
}

export function serializationFailure() {
  return new Prisma.PrismaClientKnownRequestError('serialization failure', {
    code: 'P2034',
    clientVersion: 'test',
  });
}

export async function statusOf(
  promise: Promise<unknown>,
): Promise<{ status: number; code?: string }> {
  try {
    await promise;
    return { status: 200 };
  } catch (error) {
    if (!(error instanceof HttpException))
      return { status: 500, code: undefined };
    const body = error.getResponse();
    return {
      status: error.getStatus(),
      code:
        typeof body === 'object' &&
        'code' in body &&
        typeof body.code === 'string'
          ? body.code
          : undefined,
    };
  }
}
