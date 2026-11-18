import { ForbiddenException } from '@nestjs/common';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ActivitiesCoreService } from './activities-core.service';
import { ActivitiesSessionsService } from './activities-sessions.service';
import { ActivitiesSessionsController } from './activities-sessions.controller';

/**
 * PENDING-MIGRATION-COVERAGE: activity_session_attendance @ 20260817020000_w008_activity_session_attendance.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: the session fixtures model the
 * post-migration attendance contract; green mocks are not evidence production has it.
 *
 * School-scope regressions (ADR-006 / INV-TENANCY-002). Prisma runs as
 * service_role and bypasses RLS, so every by-id activity and session read or
 * write must predicate the caller's school explicitly. The caller here holds
 * an operator/student role row in school A only; the activity lives in school B
 * and must be invisible and unwritable.
 */
const TENANT = 'tenant-1';
const SCHOOL_A = 'org-A';
const SCHOOL_B = 'org-B';
const SCOPED_A = [{ role: 'admin', organization_id: SCHOOL_A }];
const SCOPED_TEACHER_A = [{ role: 'teacher', organization_id: SCHOOL_A }];
const TENANT_WIDE = [{ role: 'admin', organization_id: null }];

function makePrisma(roleRows: unknown[]) {
  return {
    user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
    extra_curricular_activities: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'a1',
        organization_id: SCHOOL_B,
        activity_participation: [],
        activity_sessions: [],
      }),
      update: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    activity_sessions: {
      findFirst: jest.fn().mockResolvedValue({
        id: 's1',
        // FR-008: a session row always carries its leaf school.
        organization_id: SCHOOL_A,
        session_time: null,
        duration_minutes: null,
        status: 'scheduled',
      }),
      findFirstOrThrow: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    activity_participation: { findMany: jest.fn().mockResolvedValue([]) },
    activity_session_attendance: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
}

/** The activity predicate the scoped caller must send to Prisma. */
const schoolAActivityPredicate = {
  organization_id: { in: [SCHOOL_A] },
};

describe('activities school scope (INV-TENANCY-002)', () => {
  describe('activity by-id reads and writes', () => {
    it('findActivityById predicates the caller school on the activity row', async () => {
      const prisma = makePrisma(SCOPED_A);
      const service = new ActivitiesCoreService(prisma as never);

      await service.findActivityById('a1', TENANT, 'user-A');

      expect(
        prisma.extra_curricular_activities.findFirst.mock.calls[0][0].where,
      ).toEqual(
        expect.objectContaining({
          id: 'a1',
          tenant_id: TENANT,
          ...schoolAActivityPredicate,
        }),
      );
    });

    it('findActivityById fails closed with no actor (no tenant-only read)', async () => {
      const prisma = makePrisma(TENANT_WIDE);
      const service = new ActivitiesCoreService(prisma as never);

      await expect(
        service.findActivityById('a1', TENANT, ''),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        prisma.extra_curricular_activities.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('findActivityById keeps a tenant-wide caller unscoped by school', async () => {
      const prisma = makePrisma(TENANT_WIDE);
      const service = new ActivitiesCoreService(prisma as never);

      await service.findActivityById('a1', TENANT, 'user-T');

      const where =
        prisma.extra_curricular_activities.findFirst.mock.calls[0][0].where;
      expect(where).not.toHaveProperty('organization_id');
    });

    it('updateActivity verifies the school-A operator against a school-B activity', async () => {
      const prisma = makePrisma(SCOPED_A);
      const service = new ActivitiesCoreService(prisma as never);

      await service.updateActivity('a1', TENANT, 'user-A', {
        activity_name: 'X',
      });

      expect(
        prisma.extra_curricular_activities.findFirst.mock.calls[0][0].where,
      ).toEqual(expect.objectContaining(schoolAActivityPredicate));
    });

    it('deleteActivity refuses a non-admin scoped caller before any delete', async () => {
      const prisma = makePrisma(SCOPED_TEACHER_A);
      const service = new ActivitiesCoreService(prisma as never);

      await expect(
        service.deleteActivity('a1', TENANT, 'user-teacher'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('session list and by-id writes', () => {
    it('findSessions restricts sessions to activities in the caller school', async () => {
      const prisma = makePrisma(SCOPED_A);
      const service = new ActivitiesSessionsService(prisma as never);

      await service.findSessions(TENANT, 'user-A', {});

      const where = prisma.activity_sessions.findMany.mock.calls[0][0].where;
      expect(where).toEqual(
        expect.objectContaining({
          tenant_id: TENANT,
          // The session's own leaf and its activity's tenant + leaf (FR-008).
          ...schoolAActivityPredicate,
          extra_curricular_activities: {
            tenant_id: TENANT,
            ...schoolAActivityPredicate,
          },
        }),
      );
    });

    it('updateSession looks up the session only inside the caller school', async () => {
      const prisma = makePrisma(SCOPED_A);
      const service = new ActivitiesSessionsService(prisma as never);

      await service.updateSession('s1', TENANT, 'user-A', {});

      expect(prisma.activity_sessions.findFirst.mock.calls[0][0].where).toEqual(
        expect.objectContaining({
          id: 's1',
          tenant_id: TENANT,
          // The session's own leaf and its activity's tenant + leaf (FR-008).
          ...schoolAActivityPredicate,
          extra_curricular_activities: {
            tenant_id: TENANT,
            ...schoolAActivityPredicate,
          },
        }),
      );
    });

    it('cancelSession looks up the session only inside the caller school', async () => {
      const prisma = makePrisma(SCOPED_A);
      const service = new ActivitiesSessionsService(prisma as never);

      await service.cancelSession('s1', TENANT, 'user-A', 'Rain');

      expect(prisma.activity_sessions.findFirst.mock.calls[0][0].where).toEqual(
        expect.objectContaining({
          // The session's own leaf and its activity's tenant + leaf (FR-008).
          ...schoolAActivityPredicate,
          extra_curricular_activities: {
            tenant_id: TENANT,
            ...schoolAActivityPredicate,
          },
        }),
      );
    });

    it('recordSessionAttendance cannot target a session outside the caller school [PENDING MIGRATION — NOT DEPLOYED: activity_session_attendance]', async () => {
      const prisma = makePrisma(SCOPED_A);
      prisma.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
        work(prisma),
      );
      prisma.activity_sessions.findFirstOrThrow.mockResolvedValue({
        id: 's1',
        tenant_id: TENANT,
        activity_id: 'a1',
        session_date: new Date('2026-11-06T00:00:00Z'),
        session_time: null,
        duration_minutes: null,
        location: null,
        description: null,
        outcome: null,
        status: 'scheduled',
        attendance_taken: true,
        attendance_present_count: 0,
        attendance_total_count: 0,
        session_type: null,
        created_at: null,
        updated_at: null,
        extra_curricular_activities: { id: 'a1' },
        activity_session_attendance: [],
      });
      const service = new ActivitiesSessionsService(prisma as never);

      await service.recordSessionAttendance('s1', TENANT, 'user-A', []);

      expect(prisma.activity_sessions.findFirst.mock.calls[0][0].where).toEqual(
        expect.objectContaining({
          id: 's1',
          tenant_id: TENANT,
          // The session's own leaf and its activity's tenant + leaf (FR-008).
          ...schoolAActivityPredicate,
          extra_curricular_activities: {
            tenant_id: TENANT,
            ...schoolAActivityPredicate,
          },
        }),
      );
    });

    it('createSession checks the activity inside the caller school', async () => {
      const prisma = makePrisma(SCOPED_A);
      // A school-B activity is invisible to the school-A caller: the scoped
      // lookup returns no row, so the create must not run.
      prisma.extra_curricular_activities.findFirst.mockResolvedValueOnce(null);
      const service = new ActivitiesSessionsService(prisma as never);

      await service
        .createSession(
          {
            tenant_id: TENANT,
            activity_id: 'a1',
            session_date: '2026-11-06',
          },
          'user-A',
        )
        .catch(() => undefined);

      expect(
        prisma.extra_curricular_activities.findFirst.mock.calls[0][0].where,
      ).toEqual(
        expect.objectContaining({
          id: 'a1',
          tenant_id: TENANT,
          ...schoolAActivityPredicate,
        }),
      );
      expect(prisma.activity_sessions.create).not.toHaveBeenCalled();
    });
  });

  describe('session list privacy (roster exposure)', () => {
    it('does not expose the session list to STUDENT callers', () => {
      const roles: string[] =
        Reflect.getMetadata(
          ROLES_KEY,
          ActivitiesSessionsController.prototype.findSessions,
        ) ?? [];
      expect(roles).not.toHaveLength(0);
      expect(roles).not.toContain(UserRole.STUDENT);
      expect(roles).toContain(UserRole.ADMIN);
    });
  });
});
