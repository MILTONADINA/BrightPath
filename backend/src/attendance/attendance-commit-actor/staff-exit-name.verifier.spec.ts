import { fenceStaffExit } from '../../staff/staff-offboarding.helper';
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
 * Verifier probe (J045). feature-31 FR-010 says the name is null "when the
 * committer has left the tenant". A staff exit is how a teacher leaves. This
 * drives the real exit fence against a profile row that keeps what the fence
 * writes, then reads the committer name.
 */
const TENANT = 'tenant-1';
const ORG = 'org-1';
const USER = 'user-1';
const NOW = new Date('2026-11-12T10:00:00.000Z');

function world(grantsElsewhere: number) {
  const profile: Record<string, unknown> = {
    id: USER,
    tenant_id: TENANT,
    full_name: 'Amina Otieno',
    status: 'active',
  };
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
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(grantsElsewhere),
    },
    profiles: {
      updateMany: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        Object.assign(profile, data);
        return Promise.resolve({ count: 1 });
      }),
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          Object.entries(where).every(([key, value]) => profile[key] === value)
            ? profile
            : null,
        ),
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

describe('J045 verifier: committer name after a staff exit', () => {
  it.each([
    ['holds no role anywhere else', 0],
    ['still holds a role in another tenant', 1],
  ])(
    'shows no name once the committer has left the tenant and %s',
    async (_, grantsElsewhere) => {
      const { prisma, supabase, profile } = world(grantsElsewhere);

      const outcome = await fenceStaffExit(
        prisma as never,
        supabase as never,
        TENANT,
        'exit-1',
        NOW,
      );
      expect(outcome.state).toBe('effected');
      // The exit keeps the tenant binding on the profile.
      expect(profile.tenant_id).toBe(TENANT);

      await expect(
        committedActor(prisma as never, TENANT, USER),
      ).resolves.toEqual({ person_id: USER, display_name: null });
    },
  );
});
