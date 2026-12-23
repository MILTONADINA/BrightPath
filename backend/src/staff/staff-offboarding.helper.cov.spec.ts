import { ConflictException, ForbiddenException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  exitRequestRequired,
  fenceStaffExit,
  processDueStaffExits,
  scheduleStaffExit,
  staffExitArguments,
} from './staff-offboarding.helper';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import { StaffBoundaryErrorCode } from './staff-boundary-errors';
import { noCanonicalGrants } from './no-canonical-grants.spec-helper';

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

const TENANT = 'tenant-1';
const ORG = 'org-1';
const NOW = new Date('2026-11-12T10:00:00.000Z');
const PAST = new Date('2026-11-12T09:00:00.000Z');
const scope = { tenantWide: true, organizationIds: [] };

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

function makePrisma(
  transition: Record<string, unknown> | null = scheduled(PAST),
) {
  const tx: any = {
    hr_exit_transitions: {
      findFirst: jest.fn().mockResolvedValue(transition),
      findMany: jest.fn().mockResolvedValue([]),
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
    },
    classes: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    dormitories: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    user_roles: {
      deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
      count: jest.fn().mockResolvedValue(1),
    },
    profiles: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    subject_assignments: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $queryRaw: jest.fn().mockResolvedValue([{ generation: BigInt(1) }]),
  };
  tx.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(tx));
  return noCanonicalGrants(tx);
}

const makeSupabase = (result: unknown = { error: null }) => ({
  auth: { admin: { updateUserById: jest.fn().mockResolvedValue(result) } },
});

describe('staff-offboarding.helper coverage', () => {
  let errorSpy: jest.SpyInstance;
  beforeEach(() => {
    jest.clearAllMocks();
    errorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });
  afterEach(() => errorSpy.mockRestore());

  describe('scheduleStaffExit', () => {
    const request = {
      intentId: 'idem-test-1',
      effectiveAt: PAST.toISOString(),
      reason: 'Resigned',
    };
    const input = {
      tenantId: TENANT,
      actorUserId: 'admin-1',
      staffId: 'staff-1',
      scope,
      request,
      now: NOW,
    };

    it('refuses an unknown staff row as not found', async () => {
      const prisma = makePrisma();
      prisma.staff.findFirst.mockResolvedValueOnce(null);
      const exitService = { schedule: jest.fn() };
      await expect(
        scheduleStaffExit(
          { prisma, supabase: makeSupabase() as never, exitService } as never,
          input,
        ),
      ).rejects.toThrow('Employment record not found');
      expect(exitService.schedule).not.toHaveBeenCalled();
    });

    it('fences immediately when the effective instant has passed', async () => {
      const prisma = makePrisma();
      prisma.hr_exit_transitions.findFirst
        .mockResolvedValueOnce(null) // no prior intent
        .mockResolvedValue(scheduled(PAST)); // fence reload
      const supabase = makeSupabase();
      const exitService = {
        schedule: jest.fn().mockResolvedValue(scheduled(PAST)),
      };

      const result = await scheduleStaffExit(
        { prisma, supabase, exitService } as never,
        input,
      );

      expect(result).toMatchObject({
        state: 'effected',
        fenced: true,
        staff_id: 'staff-1',
      });
      expect(result.effective_at).toBe(PAST.toISOString());
      expect(prisma.hr_exit_transitions.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ state: 'effected' }),
        }),
      );
    });

    it('replays the employment a prior intent was bound to', async () => {
      const prisma = makePrisma();
      prisma.hr_exit_transitions.findFirst.mockResolvedValueOnce({
        employment_id: 'emp-9',
        organization_id: ORG,
      });
      prisma.hr_employments.findFirst.mockResolvedValueOnce({
        staff_id: 'staff-1',
      });
      const future = new Date('2026-12-01T00:00:00.000Z');
      const exitService = {
        schedule: jest.fn().mockResolvedValue(scheduled(future)),
      };

      const result = await scheduleStaffExit(
        { prisma, supabase: makeSupabase(), exitService } as never,
        input,
      );

      expect(exitService.schedule.mock.calls[0][2]).toBe('emp-9');
      expect(result).toMatchObject({ state: 'scheduled', fenced: false });
    });

    it('refuses an intent that was bound to a different staff row', async () => {
      const prisma = makePrisma();
      prisma.hr_exit_transitions.findFirst.mockResolvedValueOnce({
        employment_id: 'emp-9',
        organization_id: ORG,
      });
      prisma.hr_employments.findFirst.mockResolvedValueOnce({
        staff_id: 'staff-other',
      });
      const exitService = { schedule: jest.fn() };

      await expect(
        scheduleStaffExit(
          { prisma, supabase: makeSupabase(), exitService } as never,
          input,
        ),
      ).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
      expect(exitService.schedule).not.toHaveBeenCalled();
    });

    it('refuses when the staff member has no active employment', async () => {
      const prisma = makePrisma();
      prisma.hr_exit_transitions.findFirst.mockResolvedValueOnce(null);
      prisma.hr_employments.findFirst.mockResolvedValueOnce(null);
      const exitService = { schedule: jest.fn() };

      await expect(
        scheduleStaffExit(
          { prisma, supabase: makeSupabase(), exitService } as never,
          input,
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: StaffBoundaryErrorCode.EXIT_EMPLOYMENT_REQUIRED,
        }),
      });
      expect(exitService.schedule).not.toHaveBeenCalled();
    });
  });

  describe('fenceStaffExit', () => {
    it('refuses a missing transition, employment or staff row', async () => {
      const noTransition = makePrisma(null);
      await expect(
        fenceStaffExit(
          noTransition,
          makeSupabase() as never,
          TENANT,
          'exit-1',
          NOW,
        ),
      ).rejects.toThrow('Employment record not found');

      const noEmployment = makePrisma();
      noEmployment.hr_employments.findFirst.mockResolvedValue(null);
      await expect(
        fenceStaffExit(
          noEmployment,
          makeSupabase() as never,
          TENANT,
          'exit-1',
          NOW,
        ),
      ).rejects.toThrow('Employment record not found');

      const noStaff = makePrisma();
      noStaff.staff.findFirst.mockResolvedValue(null);
      await expect(
        fenceStaffExit(noStaff, makeSupabase() as never, TENANT, 'exit-1', NOW),
      ).rejects.toThrow('Employment record not found');
      expect(noStaff.staff.updateMany).not.toHaveBeenCalled();
    });

    it('archives the profile, bans the identity and revokes all sessions when no grant remains', async () => {
      const prisma = makePrisma();
      prisma.user_roles.count.mockResolvedValue(0);
      const supabase = makeSupabase();

      const outcome = await fenceStaffExit(
        prisma,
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
      expect(prisma.profiles.updateMany).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { status: 'archived', archived_at: NOW, updated_at: NOW },
      });
      expect(revokeAllUserSessions).toHaveBeenCalledWith(
        prisma,
        'user-1',
        expect.not.objectContaining({ tenantId: expect.anything() }),
      );
      expect(supabase.auth.admin.updateUserById).toHaveBeenCalledWith(
        'user-1',
        {
          ban_duration: '876000h',
        },
      );
    });

    it('logs but does not throw when the auth ban resolves with an error', async () => {
      const prisma = makePrisma();
      prisma.user_roles.count.mockResolvedValue(0);
      const supabase = makeSupabase({ error: { message: 'down' } });

      const outcome = await fenceStaffExit(
        prisma,
        supabase as never,
        TENANT,
        'exit-1',
        NOW,
      );

      expect(outcome.state).toBe('effected');
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('auth ban failed for user user-1'),
      );
    });

    it('logs but does not throw when the auth ban call rejects', async () => {
      const prisma = makePrisma();
      prisma.user_roles.count.mockResolvedValue(0);
      const supabase = makeSupabase();
      supabase.auth.admin.updateUserById.mockRejectedValue(
        new Error('network'),
      );

      const outcome = await fenceStaffExit(
        prisma,
        supabase as never,
        TENANT,
        'exit-1',
        NOW,
      );

      expect(outcome.state).toBe('effected');
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('staff staff-1'),
      );
    });

    it('refuses with a conflict when the transition moved concurrently', async () => {
      const prisma = makePrisma();
      prisma.hr_exit_transitions.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        fenceStaffExit(prisma, makeSupabase() as never, TENANT, 'exit-1', NOW),
      ).rejects.toThrow(ConflictException);
      expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    });

    it('retries a serialization failure then succeeds', async () => {
      const prisma = makePrisma();
      const real = prisma.$transaction.getMockImplementation();
      const p2034 = new Prisma.PrismaClientKnownRequestError('conflict', {
        code: 'P2034',
        clientVersion: 'test',
      });
      prisma.$transaction.mockRejectedValueOnce(p2034).mockImplementation(real);

      const outcome = await fenceStaffExit(
        prisma,
        makeSupabase() as never,
        TENANT,
        'exit-1',
        NOW,
      );

      expect(prisma.$transaction).toHaveBeenCalledTimes(2);
      expect(outcome.state).toBe('effected');
    });

    it('gives up with a conflict after repeated serialization failures', async () => {
      const prisma = makePrisma();
      const p2034 = new Prisma.PrismaClientKnownRequestError('conflict', {
        code: 'P2034',
        clientVersion: 'test',
      });
      prisma.$transaction.mockRejectedValue(p2034);
      await expect(
        fenceStaffExit(prisma, makeSupabase() as never, TENANT, 'exit-1', NOW),
      ).rejects.toThrow('Staff access changed concurrently; retry the request');
      expect(prisma.$transaction).toHaveBeenCalledTimes(3);
    });

    it('rethrows a non-retryable transaction error immediately', async () => {
      const prisma = makePrisma();
      prisma.$transaction.mockRejectedValue(new Error('boom'));
      await expect(
        fenceStaffExit(prisma, makeSupabase() as never, TENANT, 'exit-1', NOW),
      ).rejects.toThrow('boom');
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('processDueStaffExits', () => {
    it('counts fenced and refused transitions and clamps the batch size', async () => {
      const prisma = makePrisma();
      prisma.hr_exit_transitions.findMany.mockResolvedValue([
        { id: 'exit-1', tenant_id: TENANT },
        { id: 'exit-2', tenant_id: TENANT },
        { id: 'exit-3', tenant_id: TENANT },
      ]);
      prisma.hr_exit_transitions.findFirst
        .mockResolvedValueOnce(scheduled(PAST))
        .mockResolvedValueOnce(null)
        .mockRejectedValueOnce('plain-string');

      const result = await processDueStaffExits(
        prisma,
        makeSupabase() as never,
        NOW,
        1000,
      );

      expect(result).toEqual({ fenced: 1, refused: 2 });
      expect(prisma.hr_exit_transitions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 100,
          where: { state: 'scheduled', effective_at: { lte: NOW } },
        }),
      );
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('exit-2: DomainException'),
      );
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('exit-3: UnknownError'),
      );
    });

    it('does not count a transition that was not yet due', async () => {
      const prisma = makePrisma();
      prisma.hr_exit_transitions.findMany.mockResolvedValue([
        { id: 'exit-1', tenant_id: TENANT },
      ]);
      prisma.hr_exit_transitions.findFirst.mockResolvedValue({
        ...scheduled(PAST),
        state: 'cancelled',
      });
      const result = await processDueStaffExits(
        prisma,
        makeSupabase() as never,
        NOW,
        0,
      );
      expect(result).toEqual({ fenced: 0, refused: 0 });
      expect(prisma.hr_exit_transitions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 1 }),
      );
    });
  });

  describe('request helpers', () => {
    it('exitRequestRequired carries the EXIT_REQUEST_REQUIRED code', () => {
      expect(exitRequestRequired().getResponse()).toMatchObject({
        code: StaffBoundaryErrorCode.EXIT_REQUEST_REQUIRED,
      });
    });

    it('staffExitArguments derives tenant, actor, intent and scope server-side', () => {
      const orgScope = { tenantWide: false, organizationIds: [ORG] };
      const args = staffExitArguments(
        {
          user: { tenant_id: TENANT, sub: 'admin-1' },
          staffMutationIntent: 'idem-test-1',
          organizationScope: orgScope,
        } as never,
        { effective_at: PAST.toISOString(), reason: 'Resigned' },
      );
      expect(args).toEqual([
        TENANT,
        'admin-1',
        {
          intentId: 'idem-test-1',
          effectiveAt: PAST.toISOString(),
          reason: 'Resigned',
        },
        orgScope,
      ]);
    });

    it('staffExitArguments falls back to the no-scope default and rejects a missing tenant', () => {
      const [, , , fallback] = staffExitArguments(
        {
          user: { tenant_id: TENANT, sub: 'admin-1' },
          staffMutationIntent: 'idem-test-1',
        } as never,
        { effective_at: PAST.toISOString(), reason: 'x' },
      );
      expect(fallback.tenantWide).toBe(false);
      expect(() =>
        staffExitArguments({ staffMutationIntent: 'idem-test-1' } as never, {
          effective_at: PAST.toISOString(),
          reason: 'x',
        }),
      ).toThrow(ForbiddenException);
    });
  });
});
