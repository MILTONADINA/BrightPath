/**
 * In-memory fixture for the internal-transfer specs (FR-035, FR-036, US-31.4):
 * a two-tenant, two-sibling-school world with separately constructed actors and
 * a transaction that rolls back on error and records every write to ANY table.
 */
import { randomUUID } from 'node:crypto';

export const T = {
  TENANT: '10000000-0000-4000-8000-000000000001',
  OTHER_TENANT: '10000000-0000-4000-8000-000000000002',
  GROUP: '60000000-0000-4000-8000-000000000001',
  SOURCE: '70000000-0000-4000-8000-000000000001',
  DESTINATION: '70000000-0000-4000-8000-000000000002',
  OTHER_GROUP_SCHOOL: '70000000-0000-4000-8000-000000000003',
  OTHER_GROUP: '60000000-0000-4000-8000-000000000002',
  LEARNER: '90000000-0000-4000-8000-000000000001',
  REQUESTER: 'b0000000-0000-4000-8000-000000000001',
  SOURCE_APPROVER: 'b0000000-0000-4000-8000-000000000002',
  DESTINATION_APPROVER: 'b0000000-0000-4000-8000-000000000003',
  BOTH_SCHOOLS: 'b0000000-0000-4000-8000-000000000004',
  TENANT_WIDE: 'b0000000-0000-4000-8000-000000000005',
  STRANGER: 'b0000000-0000-4000-8000-000000000006',
  OTHER_TENANT_ADMIN: 'b0000000-0000-4000-8000-000000000007',
};

export const GRANTED_ROLE = 'admin';

/** Capability module with the four transfer grants given and no profile denial. */
export function grantedCapabilitiesModule() {
  const actual = jest.requireActual<
    typeof import('../../common/capabilities/record-boundaries.capabilities')
  >('../../common/capabilities/record-boundaries.capabilities');
  const grants: Record<string, string[]> = {};
  for (const op of Object.values(
    actual.RECORD_BOUNDARY_OPERATIONS as Record<string, string>,
  )) {
    grants[op] = op.startsWith('record-boundaries.transfer.')
      ? [GRANTED_ROLE]
      : [];
  }
  return {
    ...actual,
    RECORD_BOUNDARY_GRANTS: grants,
    RECORD_BOUNDARY_PROFILE_DENIED: new Set<string>(),
  };
}

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'OR') return (value as Where[]).some((w) => matches(row, w));
    if (value && typeof value === 'object' && 'in' in (value as Row)) {
      return ((value as { in: unknown[] }).in ?? []).includes(row[key]);
    }
    return (row[key] ?? null) === value;
  });
}

const WRITE_METHODS = new Set([
  'create',
  'createMany',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
]);

function leaf(id: string, tenant: string, parent: string | null): Row {
  return {
    id,
    tenant_id: tenant,
    type: 'school',
    is_active: true,
    parent_organization_id: parent,
  };
}

export function makeTransferWorld(
  options: { failAuditOnce?: boolean; roles?: Record<string, Row[]> } = {},
) {
  const state = {
    transfers: [] as Row[],
    audits: [] as Row[],
    writes: [] as Array<[string, string]>,
    failAuditOnce: options.failAuditOnce ?? false,
  };
  const organizations: Row[] = [
    {
      id: T.GROUP,
      tenant_id: T.TENANT,
      type: 'group',
      is_active: true,
      parent_organization_id: null,
    },
    {
      id: T.OTHER_GROUP,
      tenant_id: T.TENANT,
      type: 'group',
      is_active: true,
      parent_organization_id: null,
    },
    leaf(T.SOURCE, T.TENANT, T.GROUP),
    leaf(T.DESTINATION, T.TENANT, T.GROUP),
    leaf(T.OTHER_GROUP_SCHOOL, T.TENANT, T.OTHER_GROUP),
  ];
  const students: Row[] = [
    {
      id: T.LEARNER,
      tenant_id: T.TENANT,
      organization_id: T.SOURCE,
      deleted_at: null,
    },
  ];
  const role = (tenant: string, org: string | null) => ({
    tenant_id: tenant,
    role: GRANTED_ROLE,
    organization_id: org,
  });
  const roles: Record<string, Row[]> = options.roles ?? {
    [T.REQUESTER]: [role(T.TENANT, T.SOURCE)],
    [T.SOURCE_APPROVER]: [role(T.TENANT, T.SOURCE)],
    [T.DESTINATION_APPROVER]: [role(T.TENANT, T.DESTINATION)],
    [T.BOTH_SCHOOLS]: [role(T.TENANT, T.SOURCE), role(T.TENANT, T.DESTINATION)],
    [T.TENANT_WIDE]: [role(T.TENANT, null)],
    [T.STRANGER]: [],
    [T.OTHER_TENANT_ADMIN]: [role(T.OTHER_TENANT, T.SOURCE)],
  };

  const known: Record<string, Record<string, (args: Row) => unknown>> = {
    user_roles: {
      findMany: ({ where }) =>
        (roles[(where as Row).user_id as string] ?? [])
          .filter((r) => r.tenant_id === (where as Row).tenant_id)
          .map((r) => ({ role: r.role, organization_id: r.organization_id })),
    },
    organizations: {
      findMany: ({ where }) =>
        organizations.filter((o) => matches(o, where as Where)),
      findFirst: ({ where }) =>
        organizations.find((o) => matches(o, where as Where)) ?? null,
      count: ({ where }) =>
        organizations.filter((o) => matches(o, where as Where)).length,
    },
    students: {
      findFirst: ({ where }) =>
        students.find((s) => matches(s, where as Where)) ?? null,
    },
    internal_transfers: {
      findFirst: ({ where }) => {
        const row = state.transfers.find((t) => matches(t, where as Where));
        return row ? { ...row } : null;
      },
      create: ({ data }) => {
        const row: Row = {
          id: randomUUID(),
          source_decision: null,
          source_decided_by: null,
          source_decided_at: null,
          source_reason: null,
          source_intent_id: null,
          source_digest: null,
          destination_decision: null,
          destination_decided_by: null,
          destination_decided_at: null,
          destination_reason: null,
          destination_intent_id: null,
          destination_digest: null,
          created_at: new Date('2026-11-12T08:00:00Z'),
          ...(data as Row),
        };
        state.transfers.push(row);
        return { ...row };
      },
      updateMany: ({ where, data }) => {
        const hit = state.transfers.filter((t) => matches(t, where as Where));
        hit.forEach((t) => Object.assign(t, data as Row));
        return { count: hit.length };
      },
    },
    audit_logs: {
      create: ({ data }) => {
        if (state.failAuditOnce) {
          state.failAuditOnce = false;
          throw new Error('audit write failed');
        }
        state.audits.push(data as Row);
        return data;
      },
    },
  };

  const client: Row = new Proxy(
    {},
    {
      get(_target, delegate: string) {
        if (delegate === 'then') return undefined;
        if (delegate === '$executeRaw') return () => Promise.resolve(0);
        if (delegate === '$transaction') {
          return async (fn: (tx: unknown) => Promise<unknown>) => {
            const snapshot = {
              transfers: state.transfers.map((t) => ({ ...t })),
              audits: [...state.audits],
            };
            try {
              return await fn(client);
            } catch (error) {
              state.transfers = snapshot.transfers;
              state.audits = snapshot.audits;
              throw error;
            }
          };
        }
        return new Proxy(
          {},
          {
            get(_t, method: string) {
              return (args: Row = {}) => {
                if (WRITE_METHODS.has(method))
                  state.writes.push([delegate, method]);
                const impl = known[delegate]?.[method];
                return Promise.resolve(impl ? impl(args) : null);
              };
            },
          },
        );
      },
    },
  );
  return { prisma: client, state };
}

export function requestBody(overrides: Row = {}) {
  return {
    organization_id: T.SOURCE,
    destination_organization_id: T.DESTINATION,
    learner_id: T.LEARNER,
    effective_date: '2027-01-11',
    intent_id: randomUUID(),
    ...overrides,
  } as {
    organization_id: string;
    destination_organization_id: string;
    learner_id: string;
    effective_date: string;
    intent_id: string;
  };
}

/** The domain code of a rejected promise. */
export async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    const response = (error as { getResponse?: () => unknown }).getResponse?.();
    return (response as { code?: string })?.code ?? String(error);
  }
  return 'RESOLVED';
}
