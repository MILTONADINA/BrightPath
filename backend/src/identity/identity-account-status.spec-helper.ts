import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { APP_ROLES } from '../auth/app-roles';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { IdentityAccountService } from './identity-account.service';
import type { IdentityAccountStatusTransitionDto } from './dto/identity-account.dto';
import type {
  AccountStatusCustody,
  AccountStatusEdges,
} from './identity-account-status-edges.token';
import type { AccountStatus } from './identity-account-status.rules';

/**
 * Test support for the account status transition: an in-memory database whose
 * transaction rolls back on a throw, and whose reads evaluate the WHERE the
 * product actually sends, so a dropped tenant predicate lets the foreign row
 * through and a spec fails.
 */
export const T1 = '0a000000-0000-4000-8000-00000000000a';
export const T2 = '0b000000-0000-4000-8000-00000000000b';
export const S1 = '11111111-1111-4111-8111-111111111111';
export const S2 = '22222222-2222-4222-8222-222222222222';
export const ACTOR = 'a0000000-0000-4000-8000-0000000000a1';
export const SUBJECT = 'b0000000-0000-4000-8000-0000000000b1';
export const BYSTANDER = 'c0000000-0000-4000-8000-0000000000c1';
export const FOREIGN = 'd0000000-0000-4000-8000-0000000000d1';
/** The reviewed reason list is empty; specs supply this one. */
export const REASONS: readonly string[] = ['security_review', 'other_reason'];

export interface World {
  profiles: Row[];
  user_roles: Row[];
  access_grants: Row[];
  access_grant_revocations: Row[];
  platform_grant_revocations: Row[];
  organizations: Row[];
  public_users: Row[];
  audit_logs: Row[];
  notifications: Row[];
  trusted_devices: Row[];
}

const profile = (id: string, tenant_id: string, status = 'active'): Row => ({
  id,
  tenant_id,
  organization_id: tenant_id === T1 ? S1 : null,
  status,
});

export const role = (
  user_id: string,
  name: string,
  organization_id: string | null = null,
  tenant_id: string | null = T1,
): Row => ({ user_id, tenant_id, organization_id, role: name });

/** A live canonical grant row (public.access_grants). */
export const grant = (
  principal_id: string,
  name: string | null,
  organization_id: string | null = S1,
  tenant_id: string | null = T1,
): Row => ({
  id: `${principal_id}:${name}:${organization_id}:${tenant_id}`,
  principal_id,
  tenant_id,
  organization_id,
  role: name,
  scope_kind: tenant_id === null ? 'PLATFORM' : 'SCHOOL',
  status: 'ACTIVE',
});

export function baseWorld(): World {
  return {
    trusted_devices: [{ user_id: SUBJECT }, { user_id: BYSTANDER }],
    profiles: [
      profile(ACTOR, T1),
      profile(SUBJECT, T1),
      profile(BYSTANDER, T1),
      profile(FOREIGN, T2),
    ],
    user_roles: [
      role(ACTOR, 'admin'),
      role(SUBJECT, 'teacher', S1),
      role(BYSTANDER, 'teacher', S1),
      role(FOREIGN, 'teacher', null, T2),
    ],
    access_grants: [],
    access_grant_revocations: [],
    platform_grant_revocations: [],
    organizations: [S1, S2].map((id) => ({
      id,
      tenant_id: T1,
      type: 'school',
    })),
    public_users: [ACTOR, SUBJECT, BYSTANDER].map((id) => ({
      id,
      tenant_id: T1,
    })),
    audit_logs: [],
    notifications: [],
  };
}

const grantRows = (data: World, where: Row) => {
  const judged = { ...where };
  delete judged.OR;
  delete judged.effective_from;
  delete judged.id;
  const window = where.effective_from;
  const startedBy =
    typeof window === 'object' && window !== null && 'lte' in window
      ? window.lte
      : undefined;
  return data.access_grants.filter(
    (r) =>
      matches({ status: 'ACTIVE', scope_kind: 'SCHOOL', ...r }, judged) &&
      // The `OR` above is the window's end: an ended grant is not read.
      !(r.effective_to instanceof Date && r.effective_to <= new Date()) &&
      !(
        startedBy instanceof Date &&
        r.effective_from instanceof Date &&
        r.effective_from > startedBy
      ),
  );
};

const ofSubject = (data: World, subjectId: unknown) => [
  ...data.user_roles
    .filter((r) => r.user_id === subjectId)
    .map((r) => ({ ...r, source: 'role' })),
  ...data.access_grants
    .filter((g) => g.principal_id === subjectId)
    .map((g) => ({ ...g, source: 'grant' })),
];

/** What the raw grant reads answer, over the in-memory rows. */
function answer(data: World, query: { sql: string; values: unknown[] }) {
  const { sql, values } = query;
  // The identity row lock reads nothing the transition uses.
  if (sql.includes('FROM auth.users')) return [];
  if (sql.includes('last_active_owner')) {
    return [{ last_active_owner: isLastActiveOwner(data, values) }];
  }
  const [tenantId, subjectId] = values;
  return ofSubject(data, subjectId).filter(
    (g: Row) => g.tenant_id === tenantId,
  );
}

/** What the `last_active_owner` SQL answers, over the in-memory rows. */
function isLastActiveOwner(data: World, values: unknown[]): boolean {
  const [tenantId, subjectId] = values;
  const owners = data.user_roles.filter(
    (r) => r.tenant_id === tenantId && r.role === 'owner',
  );
  return (
    owners.some((r) => r.user_id === subjectId) &&
    !owners.some(
      (r) =>
        r.user_id !== subjectId &&
        data.profiles.some((p) => p.id === r.user_id && p.status === 'active'),
    )
  );
}

interface PageArgs {
  where: Row;
  take?: number;
  orderBy?: unknown;
}

/** `matches` models no range filter, so an `id > cursor` page is applied here. */
function pageOf(rows: Row[], { where, take, orderBy }: PageArgs): Row[] {
  const { id: cursor, ...rest } = where;
  const after =
    typeof cursor === 'object' && cursor !== null && 'gt' in cursor
      ? String(cursor.gt)
      : null;
  const found = rows.filter((r) =>
    after === null
      ? matches(r, where)
      : matches(r, rest) && String(r.id) > after,
  );
  if (orderBy) found.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return found.slice(0, take);
}

/**
 * AC19: ACTOR as a platform operator really is stored: no tenant, no role row,
 * one live platform grant. The caller tenant still comes from the request.
 */
export function makeActorOperator(data: World): void {
  for (const p of data.profiles) if (p.id === ACTOR) p.tenant_id = null;
  data.user_roles = data.user_roles.filter((r) => r.user_id !== ACTOR);
  data.access_grants.push(grant(ACTOR, 'platform_operator', null, null));
}

export function statusWorld(data: World = baseWorld()) {
  const facts = auditFactsFake();
  const project = (row: Row | undefined, select?: Row) =>
    row && select
      ? Object.fromEntries(Object.keys(select).map((k) => [k, row[k] ?? null]))
      : (row ?? null);
  const table = (rows: () => Row[]) => ({
    findUnique: jest.fn((a: { where: Row; select?: Row }) =>
      Promise.resolve(
        project(
          rows().find((r) => matches(r, a.where)),
          a.select,
        ),
      ),
    ),
    findFirst: jest.fn((a: { where: Row; select?: Row }) =>
      Promise.resolve(
        project(
          rows().find((r) => matches(r, a.where)),
          a.select,
        ),
      ),
    ),
    findMany: jest.fn((a: PageArgs) => Promise.resolve(pageOf(rows(), a))),
    updateMany: jest.fn((a: { where: Row; data: Row }) => {
      const hit = rows().filter((r) => matches(r, a.where));
      hit.forEach((r) => Object.assign(r, a.data));
      return Promise.resolve({ count: hit.length });
    }),
    create: jest.fn((a: { data: Row }) => {
      rows().push({ ...a.data });
      return Promise.resolve(a.data);
    }),
    deleteMany: jest.fn((a: { where: Row }) => {
      const all = rows();
      const kept = all.filter((r) => !matches(r, a.where));
      const count = all.length - kept.length;
      all.splice(0, all.length, ...kept);
      return Promise.resolve({ count });
    }),
  });
  const tx = {
    $executeRaw: facts.$executeRaw,
    // The raw reads of the product code: the subject's grants in the caller's
    // tenant, and whether the subject is the last owner who can still act.
    $queryRaw: jest.fn((query: { sql: string; values: unknown[] }) =>
      Promise.resolve(answer(data, query)),
    ),
    access_grants: {
      findMany: jest.fn((a: { where: Row }) =>
        Promise.resolve(grantRows(data, a.where)),
      ),
    },
    access_grant_revocations: table(() => data.access_grant_revocations),
    platform_grant_revocations: table(() => data.platform_grant_revocations),
    organizations: table(() => data.organizations),
    audit_facts: facts.audit_facts,
    profiles: table(() => data.profiles),
    user_roles: table(() => data.user_roles),
    public_users: table(() => data.public_users),
    audit_logs: table(() => data.audit_logs),
    notifications: table(() => data.notifications),
    trusted_devices: table(() => data.trusted_devices),
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (work: (t: typeof tx) => Promise<unknown>) => {
      const before = structuredClone(data);
      try {
        return await work(tx);
      } catch (error) {
        Object.assign(data, before);
        throw error;
      }
    }),
  };
  return { data, tx, prisma };
}

/**
 * Stands in for a bound source that answers "this status is this tenant's alone
 * to change" (AC8). Production binds no such source.
 */
export const SOLE_CUSTODY: AccountStatusCustody = () => Promise.resolve(true);

export const service = (
  world: ReturnType<typeof statusWorld>,
  edges?: AccountStatusEdges,
  reasons: readonly string[] = REASONS,
  custody: AccountStatusCustody = SOLE_CUSTODY,
) =>
  new IdentityAccountService(
    asPrisma(world.prisma),
    undefined,
    edges,
    reasons,
    custody,
  );

export const request = (
  over: Partial<RoleScopedRequest> = {},
): RoleScopedRequest => ({
  authorizedRoles: [APP_ROLES.ADMIN],
  user: { tenant_id: T1, sub: ACTOR, sessionId: 'sess' },
  ...over,
});

export const body = (
  to_status: AccountStatus,
  intent_id = 'e0000000-0000-4000-8000-0000000000e1',
  reason_code = 'security_review',
): IdentityAccountStatusTransitionDto => ({
  intent_id,
  to_status,
  reason_code,
});

export const statusOf = (world: World, id: string) =>
  world.profiles.find((p) => p.id === id)?.status;
