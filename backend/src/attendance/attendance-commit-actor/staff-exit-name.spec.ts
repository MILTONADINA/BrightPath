import { fenceStaffExit } from '../../staff/staff-offboarding.helper';
import { authorizeStaffExit } from '../../staff/staff-offboarding-authorization.helper';
import { committedActor } from './attendance-commit-actor.helper';

jest.mock('../../auth/tenant-owner-continuity.guard', () => ({
  assertOwnerRemainsAfterUserRemoval: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../auth/session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 1 }),
}));
jest.mock('../../staff/staff-offboarding-authorization.helper', () => ({
  ...jest.requireActual('../../staff/staff-offboarding-authorization.helper'),
  authorizeStaffExit: jest
    .fn()
    .mockResolvedValue({ tenantWide: true, organizationIds: [] }),
}));

/**
 * J045 (feature-31 FR-010): a staff exit is how a teacher leaves. It keeps
 * profiles.tenant_id, so the binding alone does not prove membership. This
 * drives the real exit fence and then reads the committer name.
 */
const TENANT = 'tenant-1';
const OTHER_TENANT = 'tenant-2';
const ORG = 'org-1';
const SIBLING_ORG = 'org-2';
const USER = 'user-1';
const NOW = new Date('2026-11-12T10:00:00.000Z');

type Row = Record<string, unknown>;

/** Equality and { in }: the predicates the exit and the name lookup send. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond && typeof cond === 'object') {
      return (cond as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === cond;
  });
}

const role = (tenantId: string, organizationId: string): Row => ({
  id: `role-${tenantId}-${organizationId}`,
  user_id: USER,
  tenant_id: tenantId,
  organization_id: organizationId,
});

/** `grants` answers the current-grant page; its predicates are proved in attendance-commit-read.spec. */
function world(otherRoles: Row[], grants: Row[] = []) {
  const profile: Row = {
    id: USER,
    tenant_id: TENANT,
    full_name: 'Amina Otieno',
    status: 'active',
  };
  let roles: Row[] = [role(TENANT, ORG), ...otherRoles];
  const count = jest.fn().mockResolvedValue({ count: 1 });
  const tx = {
    hr_exit_transitions: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'exit-1',
        tenant_id: TENANT,
        organization_id: ORG,
        employment_id: 'emp-1',
        state: 'scheduled',
        effective_at: new Date('2026-11-12T09:00:00.000Z'),
        actor_id: 'admin-1',
      }),
      updateMany: count,
    },
    hr_employments: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'emp-1', staff_id: 'staff-1' }),
      updateMany: count,
    },
    staff: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'staff-1',
        user_id: USER,
        organization_id: ORG,
      }),
      updateMany: count,
    },
    classes: { updateMany: count },
    dormitories: { updateMany: count },
    user_roles: {
      deleteMany: jest.fn(({ where }: { where: Row }) => {
        const before = roles.length;
        roles = roles.filter((r) => !matches(r, where));
        return Promise.resolve({ count: before - roles.length });
      }),
      count: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(roles.filter((r) => matches(r, where)).length),
      ),
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(roles.find((r) => matches(r, where)) ?? null),
      ),
    },
    access_grants: {
      findMany: jest.fn(
        ({ where }: { where: { principal_id: string; tenant_id: string } }) =>
          Promise.resolve(
            grants.filter(
              (g) =>
                g.principal_id === where.principal_id &&
                g.tenant_id === where.tenant_id,
            ),
          ),
      ),
    },
    access_grant_revocations: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    profiles: {
      updateMany: jest.fn(({ data }: { data: Row }) => {
        Object.assign(profile, data);
        return Promise.resolve({ count: 1 });
      }),
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(matches(profile, where) ? profile : null),
      ),
    },
    subject_assignments: { updateMany: count },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $queryRaw: jest.fn().mockResolvedValue([{ generation: BigInt(1) }]),
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const supabase = {
    auth: {
      admin: { updateUserById: jest.fn().mockResolvedValue({ error: null }) },
    },
  };
  return { prisma, supabase, profile };
}

async function exit(state: ReturnType<typeof world>) {
  const outcome = await fenceStaffExit(
    state.prisma as never,
    state.supabase as never,
    TENANT,
    'exit-1',
    NOW,
  );
  expect(outcome.state).toBe('effected');
  // The exit keeps the tenant binding on the profile.
  expect(state.profile.tenant_id).toBe(TENANT);
  return committedActor(state.prisma as never, TENANT, USER);
}

describe('J045: committer name after a staff exit', () => {
  it.each([
    ['holds no role anywhere else', []],
    ['still holds a role in another tenant', [role(OTHER_TENANT, ORG)]],
  ])(
    'shows no name once the committer has left the tenant and %s',
    async (_, otherRoles) => {
      await expect(exit(world(otherRoles))).resolves.toEqual({
        person_id: USER,
        display_name: null,
      });
    },
  );

  it('shows no name when the exit disabled the account and left a current grant behind', async () => {
    const state = world(
      [],
      [{ id: 'grant-1', principal_id: USER, tenant_id: TENANT }],
    );
    await expect(exit(state)).resolves.toEqual({
      person_id: USER,
      display_name: null,
    });
    expect(state.profile.status).toBe('archived');
  });

  it('keeps the name when a school exit leaves them at another school of the tenant', async () => {
    jest
      .mocked(authorizeStaffExit)
      .mockResolvedValueOnce({ tenantWide: false, organizationIds: [ORG] });
    await expect(exit(world([role(TENANT, SIBLING_ORG)]))).resolves.toEqual({
      person_id: USER,
      display_name: 'Amina Otieno',
    });
  });
});
