import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ActivitiesCoreService } from './activities-core.service';
import { ActivitiesSessionsService } from './activities-sessions.service';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * INV-TENANCY-002: Prisma is service_role (RLS bypassed), so every activity and
 * session lookup/write must carry the caller's school scope, not tenant only.
 * PENDING-MIGRATION-COVERAGE: activity_session_attendance @
 * 20260817020000_w008_activity_session_attendance.sql (fixture models the
 * post-migration contract).
 */
describe('activities school scope (INV-TENANCY-002)', () => {
  const SCOPE = { organization_id: { in: ['org-A'] } };
  const prisma = {
    user_roles: { findMany: jest.fn() },
    extra_curricular_activities: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    staff: { findFirst: jest.fn() },
    activity_sessions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findFirstOrThrow: jest.fn(),
    },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  };
  const asPrisma = () => prisma as unknown as PrismaService;
  const core = new ActivitiesCoreService(asPrisma());
  const sessions = new ActivitiesSessionsService(asPrisma());

  const teacherAtA = () =>
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'org-A' },
    ]);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.activity_sessions.findMany.mockResolvedValue([]);
    prisma.activity_sessions.count.mockResolvedValue(0);
  });

  describe('activities', () => {
    it('findActivityById filters by the caller school and 404s a foreign one', async () => {
      teacherAtA();
      prisma.extra_curricular_activities.findFirst.mockResolvedValue(null);
      await expect(
        core.findActivityById('act-B', 't1', 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        prisma.extra_curricular_activities.findFirst.mock.calls[0][0].where,
      ).toEqual({ id: 'act-B', tenant_id: 't1', ...SCOPE });
    });

    it('findActivityById fails closed without an actor', async () => {
      await expect(core.findActivityById('a', 't1', '')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(
        prisma.extra_curricular_activities.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('updateActivity 404s a foreign-school activity and never writes', async () => {
      teacherAtA();
      prisma.extra_curricular_activities.findFirst.mockResolvedValue(null);
      await expect(
        core.updateActivity('act-B', 't1', { activity_name: 'X' }, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.extra_curricular_activities.update).not.toHaveBeenCalled();
    });

    it('updateActivity validates coordinator_id in the activity school and scopes the write', async () => {
      teacherAtA();
      prisma.extra_curricular_activities.findFirst.mockResolvedValue({
        id: 'act-A',
        organization_id: 'org-A',
      });
      prisma.staff.findFirst.mockResolvedValue({ id: 'st-1' });
      prisma.extra_curricular_activities.update.mockResolvedValue({});
      await core.updateActivity(
        'act-A',
        't1',
        { coordinator_id: 'st-1' },
        'u1',
      );
      expect(prisma.staff.findFirst.mock.calls[0][0].where).toEqual({
        id: 'st-1',
        tenant_id: 't1',
        organization_id: 'org-A',
        deleted_at: null,
      });
      expect(
        prisma.extra_curricular_activities.update.mock.calls[0][0].where,
      ).toEqual({ id: 'act-A', tenant_id: 't1', organization_id: 'org-A' });
    });

    it('updateActivity rejects a coordinator from another school', async () => {
      teacherAtA();
      prisma.extra_curricular_activities.findFirst.mockResolvedValue({
        id: 'act-A',
        organization_id: 'org-A',
      });
      prisma.staff.findFirst.mockResolvedValue(null);
      await expect(
        core.updateActivity('act-A', 't1', { coordinator_id: 'st-B' }, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.extra_curricular_activities.update).not.toHaveBeenCalled();
    });

    it('deleteActivity writes with the activity school predicate itself', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'org-A' },
      ]);
      prisma.extra_curricular_activities.findFirst.mockResolvedValue({
        id: 'act-A',
        organization_id: 'org-A',
      });
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ id: 'act-A' }]),
        activity_participation: { count: jest.fn().mockResolvedValue(0) },
        activity_sessions: { count: jest.fn().mockResolvedValue(0) },
        extra_curricular_activities: {
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      prisma.$transaction.mockImplementation((cb: (t: typeof tx) => unknown) =>
        cb(tx),
      );
      await core.deleteActivity('act-A', 't1', 'u1');
      expect(tx.extra_curricular_activities.deleteMany).toHaveBeenCalledWith({
        where: { id: 'act-A', tenant_id: 't1', organization_id: 'org-A' },
      });
    });

    it('deleteActivity requires an admin role row (a teacher row cannot delete)', async () => {
      teacherAtA();
      await expect(
        core.deleteActivity('act-A', 't1', 'u1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('sessions', () => {
    const SESSION_SCOPE = { extra_curricular_activities: SCOPE };

    it('createSession looks the activity up inside the caller school', async () => {
      teacherAtA();
      prisma.extra_curricular_activities.findFirst.mockResolvedValue(null);
      await expect(
        sessions.createSession({
          tenant_id: 't1',
          actor_user_id: 'u1',
          activity_id: 'act-B',
          session_date: '2026-10-19',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        prisma.extra_curricular_activities.findFirst.mock.calls[0][0].where,
      ).toEqual({ id: 'act-B', tenant_id: 't1', ...SCOPE });
    });

    it('findSessions only lists sessions of activities in the caller school', async () => {
      teacherAtA();
      await sessions.findSessions('t1', undefined, 'u1');
      expect(prisma.activity_sessions.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        ...SESSION_SCOPE,
      });
    });

    it('updateSession and cancelSession 404 a foreign-school session', async () => {
      teacherAtA();
      prisma.activity_sessions.findFirst.mockResolvedValue(null);
      await expect(
        sessions.updateSession('s-B', 't1', {}, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        sessions.cancelSession('s-B', 't1', 'rain', 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      for (const call of prisma.activity_sessions.findFirst.mock.calls) {
        expect(call[0].where).toEqual({
          id: 's-B',
          tenant_id: 't1',
          ...SESSION_SCOPE,
        });
      }
      expect(prisma.activity_sessions.update).not.toHaveBeenCalled();
    });

    it('updateSession and cancelSession writes carry the school predicate themselves', async () => {
      teacherAtA();
      prisma.activity_sessions.findFirst.mockResolvedValue({
        id: 's-A',
        status: 'scheduled',
        session_time: null,
        duration_minutes: null,
      });
      prisma.activity_sessions.update.mockResolvedValue({ id: 's-A' });
      prisma.activity_sessions.updateMany.mockResolvedValue({ count: 1 });
      prisma.activity_sessions.findFirstOrThrow.mockResolvedValue({
        id: 's-A',
      });
      await sessions.updateSession('s-A', 't1', { location: 'Gym' }, 'u1');
      await sessions.cancelSession('s-A', 't1', 'rain', 'u1');
      expect(prisma.activity_sessions.update.mock.calls[0][0].where).toEqual({
        id: 's-A',
        tenant_id: 't1',
        ...SESSION_SCOPE,
      });
      expect(
        prisma.activity_sessions.updateMany.mock.calls[0][0].where,
      ).toEqual({
        id: 's-A',
        tenant_id: 't1',
        ...SESSION_SCOPE,
        status: { not: 'cancelled' },
      });
    });

    it('updateSession refuses any status change on a cancelled session (first-cancel-wins)', async () => {
      teacherAtA();
      prisma.activity_sessions.findFirst.mockResolvedValue({
        id: 's-A',
        status: 'cancelled',
        session_time: null,
        duration_minutes: null,
      });
      await expect(
        sessions.updateSession('s-A', 't1', { status: 'scheduled' }, 'u1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.activity_sessions.update).not.toHaveBeenCalled();
    });

    it('updateSession still edits other fields of a cancelled session', async () => {
      teacherAtA();
      prisma.activity_sessions.findFirst.mockResolvedValue({
        id: 's-A',
        status: 'cancelled',
        session_time: null,
        duration_minutes: null,
      });
      prisma.activity_sessions.update.mockResolvedValue({ id: 's-A' });
      await sessions.updateSession('s-A', 't1', { location: 'Gym' }, 'u1');
      expect(prisma.activity_sessions.update).toHaveBeenCalledTimes(1);
    });

    describe('session list audience and projection', () => {
      const row = (organization_id: string) => ({
        id: `s-${organization_id}`,
        tenant_id: 't1',
        activity_id: 'act',
        session_date: new Date('2026-10-19'),
        session_time: null,
        duration_minutes: null,
        status: 'scheduled',
        attendance_present_count: 3,
        attendance_total_count: 4,
        created_at: new Date('2026-10-01T00:00:00Z'),
        updated_at: new Date('2026-10-01T00:00:00Z'),
        extra_curricular_activities: { organization_id },
      });

      it('refuses a student with 403 and reads no session', async () => {
        prisma.user_roles.findMany.mockResolvedValue([
          { role: 'student', organization_id: 'org-A' },
        ]);
        await expect(
          sessions.findSessions('t1', undefined, 'u1'),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.activity_sessions.findMany).not.toHaveBeenCalled();
        expect(prisma.activity_sessions.count).not.toHaveBeenCalled();
      });

      it('does not let a student role row ride alongside staff in another school', async () => {
        prisma.user_roles.findMany.mockResolvedValue([
          { role: 'teacher', organization_id: 'org-A' },
          { role: 'student', organization_id: 'org-B' },
        ]);
        prisma.activity_sessions.findMany.mockResolvedValue([]);
        prisma.activity_sessions.count.mockResolvedValue(0);
        await sessions.findSessions('t1', undefined, 'u1');
        const where = prisma.activity_sessions.findMany.mock.calls[0][0].where;
        expect(JSON.stringify(where)).toContain('org-A');
        expect(JSON.stringify(where)).not.toContain('org-B');
      });

      it('never loads the attendance relation and returns counts, not a roster', async () => {
        teacherAtA();
        prisma.activity_sessions.findMany.mockResolvedValue([row('org-A')]);
        prisma.activity_sessions.count.mockResolvedValue(1);
        const page = await sessions.findSessions('t1', undefined, 'u1');
        const args = prisma.activity_sessions.findMany.mock.calls[0][0];
        expect(args.include).toEqual({ extra_curricular_activities: true });
        expect(page.data[0]).not.toHaveProperty('attendees');
        expect(page.data[0]).toMatchObject({
          attendance_present_count: 3,
          attendance_total_count: 4,
        });
      });
    });

    it('recordSessionAttendance claims and re-reads the session inside the school', async () => {
      teacherAtA();
      const tx = {
        activity_sessions: {
          findFirst: jest.fn().mockResolvedValue({
            id: 's-A',
            activity_id: 'act-A',
            session_date: new Date('2026-10-19'),
            status: 'scheduled',
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findFirstOrThrow: jest.fn().mockResolvedValue({
            id: 's-A',
            session_date: new Date('2026-10-19'),
            created_at: new Date('2026-10-01T00:00:00Z'),
            updated_at: new Date('2026-10-01T00:00:00Z'),
            activity_session_attendance: [],
          }),
        },
        activity_session_attendance: {
          deleteMany: jest.fn(),
          createMany: jest.fn(),
        },
      };
      prisma.$transaction.mockImplementation((cb: (t: typeof tx) => unknown) =>
        cb(tx),
      );
      await sessions.recordSessionAttendance('s-A', 't1', [], 'u1');
      expect(tx.activity_sessions.updateMany.mock.calls[0][0].where).toEqual({
        id: 's-A',
        tenant_id: 't1',
        ...SESSION_SCOPE,
        status: { not: 'cancelled' },
      });
      expect(
        tx.activity_sessions.findFirstOrThrow.mock.calls[0][0].where,
      ).toEqual({ id: 's-A', tenant_id: 't1', ...SESSION_SCOPE });
    });

    it('recordSessionAttendance looks the session up inside the caller school', async () => {
      teacherAtA();
      const tx = { activity_sessions: { findFirst: jest.fn() } };
      tx.activity_sessions.findFirst.mockResolvedValue(null);
      prisma.$transaction.mockImplementation((cb: (t: typeof tx) => unknown) =>
        cb(tx),
      );
      await expect(
        sessions.recordSessionAttendance('s-B', 't1', [], 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(tx.activity_sessions.findFirst.mock.calls[0][0].where).toEqual({
        id: 's-B',
        tenant_id: 't1',
        ...SESSION_SCOPE,
      });
    });
  });
});
