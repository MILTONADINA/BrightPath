import { fenceStaffExit, scheduleStaffExit } from './staff-offboarding.helper';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import { authorizeStaffExit } from './staff-offboarding-authorization.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { SupabaseClient } from '@supabase/supabase-js';

jest.mock('../auth/tenant-owner-continuity.guard', () => ({
  assertOwnerRemainsAfterUserRemoval: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../auth/session-tracking.helper', () => ({
  revokeAllUserSessions: jest.fn().mockResolvedValue({ count: 1 }),
}));
jest.mock('./staff-offboarding-authorization.helper', () => ({
  ...jest.requireActual('./staff-offboarding-authorization.helper'),
  authorizeStaffExit: jest
    .fn()
    .mockResolvedValue({ tenantWide: true, organizationIds: [] }),
}));

/**
 * FR-013 / US-17.2 (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001): schedule an exit
 * and at the effective boundary fence configured grants/sessions while
 * retaining employment and academic/financial history.
 */
const TENANT = 'tenant-1';
const ORG = 'org-1';
const NOW = new Date('2026-11-12T10:00:00.000Z');
const FUTURE = new Date('2026-12-01T00:00:00.000Z');
const scope = { tenantWide: true, organizationIds: [] };

function makePrisma(transition: Record<string, unknown>) {
  const tx = {
    hr_exit_transitions: {
      findFirst: jest.fn().mockResolvedValue(transition),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    hr_employments: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'emp-1', staff_id: 'staff-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    staff: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
        organization_id: ORG,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    classes: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    dormitories: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    user_roles: {
      deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
      count: jest.fn().mockResolvedValue(1),
    },
    user_sessions: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    profiles: { updateMany: jest.fn() },
    subject_assignments: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    // Feature 36 FR-003: a fence that removes grants bumps the principal's
    // authority generation (INSERT .. ON CONFLICT .. RETURNING generation).
    $queryRaw: jest.fn().mockResolvedValue([{ generation: BigInt(1) }]),
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, tx };
}

const supabase = {
  auth: {
    admin: { updateUserById: jest.fn().mockResolvedValue({ error: null }) },
  },
};

function scheduled(effectiveAt: Date) {
  return {
    id: 'exit-1',
    tenant_id: TENANT,
    organization_id: ORG,
    employment_id: 'emp-1',
    state: 'scheduled',
    effective_at: effectiveAt,
    actor_id: 'admin-1',
  };
}

describe('FR-013 DELETE /staff/:id schedules a cancellable exit', () => {
  beforeEach(() => jest.clearAllMocks());

  it('schedules for the future and changes no grant or session before the boundary', async () => {
    const { prisma, tx } = makePrisma(scheduled(FUTURE));
    tx.hr_exit_transitions.findFirst.mockResolvedValueOnce(null);
    tx.hr_employments.findFirst.mockResolvedValueOnce({ id: 'emp-1' });
    const exitService = {
      schedule: jest.fn().mockResolvedValue(scheduled(FUTURE)),
    };

    const result = await scheduleStaffExit(
      {
        prisma: prisma as never,
        supabase: supabase as never,
        exitService: exitService as never,
      },
      {
        tenantId: TENANT,
        actorUserId: 'admin-1',
        staffId: 'staff-1',
        scope,
        request: {
          intentId: '7f3c2f9e-1b1a-4c55-9a43-2f0a3c8d1e11',
          effectiveAt: FUTURE.toISOString(),
          reason: 'Resigned',
        },
        now: NOW,
      },
    );

    expect(exitService.schedule).toHaveBeenCalledWith(
      TENANT,
      scope,
      'emp-1',
      expect.objectContaining({ effective_at: FUTURE.toISOString() }),
      'admin-1',
      NOW,
    );
    expect(result).toMatchObject({
      state: 'scheduled',
      fenced: false,
      staff_id: 'staff-1',
    });
    expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
    expect(tx.staff.updateMany).not.toHaveBeenCalled();
  });

  it('is a no-op before the effective instant', async () => {
    const { prisma, tx } = makePrisma(scheduled(FUTURE));

    const outcome = await fenceStaffExit(
      prisma as never,
      supabase as never,
      TENANT,
      'exit-1',
      NOW,
    );

    expect(outcome.state).toBe('scheduled');
    expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
  });

  it('at the boundary fences only this tenant grants and sessions and retains history', async () => {
    const { prisma, tx } = makePrisma(
      scheduled(new Date('2026-11-12T09:00:00.000Z')),
    );

    const outcome = await fenceStaffExit(
      prisma as never,
      supabase as never,
      TENANT,
      'exit-1',
      NOW,
    );

    expect(outcome).toEqual({
      transitionId: 'exit-1',
      state: 'effected',
      grantsFenced: 2,
    });
    expect(tx.user_roles.deleteMany).toHaveBeenCalledWith({
      where: { user_id: 'user-1', tenant_id: TENANT },
    });
    expect(revokeAllUserSessions).toHaveBeenCalledWith(
      tx,
      'user-1',
      expect.objectContaining({ tenantId: TENANT }),
    );
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    // History retained: no delete, no tombstone; status transitions only.
    expect(tx.staff.delete).not.toHaveBeenCalled();
    expect(tx.staff.deleteMany).not.toHaveBeenCalled();
    const staffWrite = tx.staff.updateMany.mock.calls[0][0];
    expect(staffWrite.data).not.toHaveProperty('deleted_at');
    expect(staffWrite.data.employment_status).toBe('terminated');
    expect(tx.hr_employments.updateMany.mock.calls[0][0].data.status).toBe(
      'ended',
    );
    expect(tx.subject_assignments.updateMany.mock.calls[0][0].data).toEqual(
      expect.objectContaining({ is_active: false }),
    );
    // Another tenant grant survives, so the identity is not archived.
    expect(tx.profiles.updateMany).not.toHaveBeenCalled();
    const moved = tx.hr_exit_transitions.updateMany.mock.calls[0][0];
    expect(moved.data.state).toBe('effected');
    expect(typeof moved.data.fencing_event_ref).toBe('string');
  });

  it('does nothing for a cancelled exit even after its instant', async () => {
    const { prisma, tx } = makePrisma({
      ...scheduled(new Date('2026-11-01T00:00:00.000Z')),
      state: 'cancelled',
    });

    const outcome = await fenceStaffExit(
      prisma as never,
      supabase as never,
      TENANT,
      'exit-1',
      NOW,
    );

    expect(outcome.state).toBe('cancelled');
    expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
  });

  // INV-TENANCY-001 (class IDENTITY_LIFECYCLE): the cross-tenant grant count
  // decides the global disable. It is a READ; the effect and the tenant audit
  // row must be identical whether or not a grant survives elsewhere.
  const auditedChanges = (tx: { audit_logs: { create: jest.Mock } }) => {
    const fenceAudit = tx.audit_logs.create.mock.calls
      .map(([arg]) => arg)
      .find((arg) => arg?.data?.action === 'employment.exit.fence');
    const { fencing_event_ref: _ref, ...rest } = fenceAudit.data.changes;
    return rest;
  };

  it('reports the same tenant-scoped session outcome whether or not a grant survives elsewhere', async () => {
    const fence = async (grantsElsewhere: number) => {
      const { prisma, tx } = makePrisma(
        scheduled(new Date('2026-11-12T09:00:00.000Z')),
      );
      tx.user_roles.count.mockResolvedValue(grantsElsewhere);
      const outcome = await fenceStaffExit(
        prisma as never,
        supabase as never,
        TENANT,
        'exit-1',
        NOW,
      );
      return { outcome, tx };
    };

    const survivor = await fence(1);
    const lastGrant = await fence(0);

    expect(survivor.outcome).toEqual(lastGrant.outcome);
    expect(auditedChanges(survivor.tx)).toEqual(auditedChanges(lastGrant.tx));
    expect(auditedChanges(lastGrant.tx).sessions).toBe('revoked');
    // Only the branch that proved no grant remains anywhere disables the
    // identity globally; the actor-visible outcome did not change.
    expect(survivor.tx.profiles.updateMany).not.toHaveBeenCalled();
    expect(lastGrant.tx.profiles.updateMany).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: expect.objectContaining({ status: 'archived' }),
    });
  });

  it('keeps a school-scoped fence audit identical and revokes other tenants only on the last grant', async () => {
    jest.mocked(authorizeStaffExit).mockResolvedValue({
      tenantWide: false,
      organizationIds: [ORG],
    });
    const fence = async (grantsElsewhere: number) => {
      const { prisma, tx } = makePrisma(
        scheduled(new Date('2026-11-12T09:00:00.000Z')),
      );
      tx.user_roles.count.mockResolvedValue(grantsElsewhere);
      jest.mocked(revokeAllUserSessions).mockClear();
      const outcome = await fenceStaffExit(
        prisma as never,
        supabase as never,
        TENANT,
        'exit-1',
        NOW,
      );
      return {
        outcome,
        tx,
        sessionCalls: [...jest.mocked(revokeAllUserSessions).mock.calls],
      };
    };

    const survivor = await fence(1);
    const lastGrant = await fence(0);

    // Same outcome and same audit trail: neither states the global decision.
    expect(survivor.outcome).toEqual(lastGrant.outcome);
    expect(auditedChanges(survivor.tx)).toEqual(auditedChanges(lastGrant.tx));
    expect(auditedChanges(lastGrant.tx).sessions).toBe('none');
    // A surviving grant elsewhere means NO other-tenant session is revoked.
    expect(survivor.sessionCalls).toHaveLength(0);
    // The last grant disables the identity, which ends every session.
    expect(lastGrant.sessionCalls).toHaveLength(1);
    expect(lastGrant.sessionCalls[0][2]).not.toHaveProperty('tenantId');

    jest
      .mocked(authorizeStaffExit)
      .mockReset()
      .mockResolvedValue({ tenantWide: true, organizationIds: [] });
  });

  // The mock client is structurally a subset of PrismaService; these two
  // helpers are the only narrowing point for the new school-scope cases.
  const asPrisma = (value: unknown) => value as PrismaService;
  const asSupabase = (value: unknown) => value as SupabaseClient;

  // ADR-006 SCHOOL-SCOPE-AC-003: a school-scoped exit must not cut the grant
  // a sibling school relies on.
  it('school-scoped fence deletes only the actor-school grants and leaves a sibling-school grant', async () => {
    jest
      .mocked(authorizeStaffExit)
      .mockResolvedValueOnce({ tenantWide: false, organizationIds: [ORG] });
    const { prisma, tx } = makePrisma(
      scheduled(new Date('2026-11-12T09:00:00.000Z')),
    );
    tx.user_roles.count.mockResolvedValue(1);

    await fenceStaffExit(
      asPrisma(prisma),
      asSupabase(supabase),
      TENANT,
      'exit-1',
      NOW,
    );

    expect(tx.user_roles.deleteMany).toHaveBeenCalledWith({
      where: {
        user_id: 'user-1',
        tenant_id: TENANT,
        organization_id: { in: [ORG] },
      },
    });
  });

  it('school-scoped fence with a surviving sibling grant leaves sessions active', async () => {
    jest
      .mocked(authorizeStaffExit)
      .mockResolvedValueOnce({ tenantWide: false, organizationIds: [ORG] });
    const { prisma, tx } = makePrisma(
      scheduled(new Date('2026-11-12T09:00:00.000Z')),
    );
    tx.user_roles.count.mockResolvedValue(1);
    jest.mocked(revokeAllUserSessions).mockClear();

    await fenceStaffExit(
      asPrisma(prisma),
      asSupabase(supabase),
      TENANT,
      'exit-1',
      NOW,
    );

    expect(revokeAllUserSessions).not.toHaveBeenCalled();
    expect(tx.user_sessions.updateMany).not.toHaveBeenCalled();
  });
});
