/**
 * Test-only in-memory Prisma stand-in for the feature 62 authority specs
 * (FR-009/010/011/013/014, US-62.5). It implements just the query shapes the
 * authority services use, applying every `where` predicate literally, so a
 * missing tenant or leaf predicate in the service shows up as a leaked row.
 */
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';

type Row = Record<string, any>;
type Where = Record<string, any>;

function matchValue(value: any, cond: any): boolean {
  if (cond === null) return value === null || value === undefined;
  if (cond instanceof Date)
    return value instanceof Date && value.getTime() === cond.getTime();
  if (typeof cond === 'object' && !Array.isArray(cond)) {
    if (
      'not' in cond &&
      !(cond.not === null
        ? value !== null && value !== undefined
        : value !== cond.not)
    )
      return false;
    if ('in' in cond && !cond.in.includes(value)) return false;
    if (
      'gt' in cond &&
      !(value !== null && value !== undefined && value > cond.gt)
    )
      return false;
    if (
      'lt' in cond &&
      !(value !== null && value !== undefined && value < cond.lt)
    )
      return false;
    if (
      'lte' in cond &&
      !(value !== null && value !== undefined && value <= cond.lte)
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
  const ordered = (args: any) => {
    let out = rows.filter((r) => matches(r, args?.where));
    if (args?.orderBy?.id === 'asc')
      out = [...out].sort((a, b) => (a.id < b.id ? -1 : 1));
    if (args?.distinct) {
      const seen = new Set<string>();
      out = out.filter((r) => {
        const key = args.distinct.map((k: string) => String(r[k])).join('|');
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    return typeof args?.take === 'number' ? out.slice(0, args.take) : out;
  };
  return {
    rows,
    findFirst: jest.fn((args: any) => {
      const row = ordered({ ...args, take: 1 })[0];
      return Promise.resolve(row ? pick(row, args?.select) : null);
    }),
    findMany: jest.fn((args: any) =>
      Promise.resolve(ordered(args).map((r) => pick(r, args?.select))),
    ),
    count: jest.fn((args: any) =>
      Promise.resolve(rows.filter((r) => matches(r, args?.where)).length),
    ),
    create: jest.fn((args: any) => {
      const row = {
        id: randomUUID(),
        created_at: new Date(),
        ...defaults(),
        ...args.data,
      };
      rows.push(row);
      return Promise.resolve(pick(row, args?.select));
    }),
    createMany: jest.fn((args: any) => {
      for (const data of args.data)
        rows.push({
          id: randomUUID(),
          created_at: new Date(),
          ...defaults(),
          ...data,
        });
      return Promise.resolve({ count: args.data.length });
    }),
    updateMany: jest.fn((args: any) => {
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
  const organizations = table([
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
  ]);
  const prisma: any = {
    organizations,
    user_roles: table([]),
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
  prisma.$transaction = jest.fn((fn: (tx: any) => unknown) =>
    Promise.resolve(fn(prisma)),
  );
  return prisma;
}

export function grantRole(
  prisma: any,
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
}

export function assignment(prisma: any, row: Row) {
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
  } catch (error: any) {
    const body =
      typeof error?.getResponse === 'function' ? error.getResponse() : {};
    return {
      status: typeof error?.getStatus === 'function' ? error.getStatus() : 500,
      code: body?.code,
    };
  }
}
