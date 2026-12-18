import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { CounselingSessionsService } from './counseling-sessions.service';
import { PrismaService } from '../prisma/prisma.service';
import { scopeFromRoleRowsForCapabilities } from '../common/organization-scope.helper';
import { COUNSELING_ROLES } from './counseling.access';

const TENANT = 't-1';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };
const SCHOOL_A_FROM_MIXED_ROLES = scopeFromRoleRowsForCapabilities(
  [
    { role: 'admin', organization_id: 'school-a' },
    { role: 'student', organization_id: 'school-b' },
  ],
  COUNSELING_ROLES,
);

const row = (over: Record<string, unknown> = {}) => ({
  id: 's-1',
  tenant_id: TENANT,
  student_id: 'stu-1',
  counselor_id: 'c-1',
  session_type: 'academic',
  session_date: new Date('2026-06-04T00:00:00.000Z'),
  session_time: new Date('1970-01-01T14:30:00.000Z'),
  duration_minutes: 30,
  reason: 'Reason',
  notes: null,
  recommendations: null,
  follow_up_required: false,
  follow_up_date: null,
  status: 'scheduled',
  parent_notified: false,
  confidential: true,
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  ...over,
});

describe('CounselingSessionsService', () => {
  let service: CounselingSessionsService;
  let prisma: {
    counseling_sessions: {
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      count: jest.Mock;
      update: jest.Mock;
    };
    students: { findMany: jest.Mock; findFirst: jest.Mock };
    staff: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      counseling_sessions: {
        create: jest.fn().mockResolvedValue(row()),
        findMany: jest.fn().mockResolvedValue([row()]),
        findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
        count: jest.fn().mockResolvedValue(1),
        update: jest.fn().mockResolvedValue(row()),
      },
      students: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'stu-1',
            first_name: 'Ada',
            last_name: 'Lovelace',
            admission_number: 'ADM-1',
          },
        ]),
        findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }),
      },
      staff: {
        findFirst: jest.fn().mockResolvedValue({ id: 'c-1' }),
      },
      // resolveTenantLocalDate → tenants.findUnique for the tenant-local "today".
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CounselingSessionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CounselingSessionsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('fails closed when the route-authorizing school scope is absent', async () => {
      await expect(
        service.create(TENANT, undefined, { student_id: 'stu-1' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('does not let an unrelated school-B role authorize a school-B student', async () => {
      prisma.students.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.create(TENANT, SCHOOL_A_FROM_MIXED_ROLES, {
          student_id: 'student-school-b',
        }),
      ).rejects.toThrow('Student student-school-b not found');

      expect(SCHOOL_A_FROM_MIXED_ROLES).toEqual({
        tenantWide: false,
        organizationIds: ['school-a'],
      });
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'student-school-b',
          tenant_id: TENANT,
          deleted_at: null,
          organization_id: { in: ['school-a'] },
        },
        select: { id: true },
      });
      expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
    });

    it('rejects a student that is not in the caller tenant (404, no insert)', async () => {
      prisma.students.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.create(TENANT, TENANT_WIDE, { student_id: 'foreign-stu' }),
      ).rejects.toThrow('Student foreign-stu not found');
      expect(prisma.students.findFirst.mock.calls[0][0].where).toEqual({
        id: 'foreign-stu',
        tenant_id: TENANT,
        deleted_at: null,
      });
      expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
    });

    it('rejects a counselor that is not in the caller tenant (404, no insert)', async () => {
      prisma.staff.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.create(TENANT, TENANT_WIDE, {
          student_id: 'stu-1',
          counselor_id: 'foreign-c',
        }),
      ).rejects.toThrow('Staff member not found');
      expect(prisma.staff.findFirst.mock.calls[0][0].where).toEqual({
        id: 'foreign-c',
        tenant_id: TENANT,
        deleted_at: null,
      });
      expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
    });

    it('verifies a supplied counselor against the tenant before inserting', async () => {
      await service.create(TENANT, TENANT_WIDE, {
        student_id: 'stu-1',
        counselor_id: 'c-1',
      });
      expect(prisma.staff.findFirst.mock.calls[0][0].where).toEqual({
        id: 'c-1',
        tenant_id: TENANT,
        deleted_at: null,
      });
      expect(prisma.counseling_sessions.create).toHaveBeenCalled();
    });

    it('skips the staff check when no counselor is supplied', async () => {
      await service.create(TENANT, TENANT_WIDE, { student_id: 'stu-1' });
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
      expect(prisma.counseling_sessions.create).toHaveBeenCalled();
    });

    it('converts a full ISO instant to the tenant-local date and time', async () => {
      await service.create(TENANT, TENANT_WIDE, {
        student_id: 'stu-1',
        counselor_id: null,
        date: '2026-06-04T14:30:00.000Z',
        type: 'academic',
        notes: 'Chat',
      });
      const data = prisma.counseling_sessions.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe(TENANT);
      expect(data.counselor_id).toBeNull();
      expect(data.session_date.toISOString()).toBe('2026-06-04T00:00:00.000Z');
      expect(data.session_time.toISOString()).toBe('1970-01-01T17:30:00.000Z');
      expect(data.session_type).toBe('academic');
      expect(data.reason).toBe('Chat'); // derived from notes
      expect(data.confidential).toBe(true);
    });

    it('honours rich fields and explicit reason/confidential', async () => {
      await service.create(TENANT, TENANT_WIDE, {
        student_id: 'stu-1',
        session_date: '2026-06-04',
        session_time: '09:15',
        session_type: 'behavioral',
        reason: 'Explicit',
        is_confidential: false,
        follow_up_date: '2026-06-18',
        duration_minutes: 60,
      });
      const data = prisma.counseling_sessions.create.mock.calls[0][0].data;
      expect(data.session_time.toISOString()).toBe('1970-01-01T09:15:00.000Z');
      expect(data.reason).toBe('Explicit');
      expect(data.confidential).toBe(false);
      expect(data.follow_up_date.toISOString()).toBe(
        '2026-06-18T00:00:00.000Z',
      );
    });

    it('defaults reason and session_date when none supplied', async () => {
      await service.create(TENANT, TENANT_WIDE, { student_id: 'stu-1' });
      const data = prisma.counseling_sessions.create.mock.calls[0][0].data;
      expect(data.reason).toBe('Counseling session');
      expect(data.session_time).toBeNull();
      expect(typeof data.session_date.toISOString()).toBe('string');
    });

    it('returns the row with the joined student', async () => {
      const res = await service.create(TENANT, TENANT_WIDE, {
        student_id: 'stu-1',
      });
      expect(res.student).toEqual({
        first_name: 'Ada',
        last_name: 'Lovelace',
        admission_number: 'ADM-1',
      });
    });
  });

  describe('findAll', () => {
    it('filters confidential rows by the school of the route-authorizing role', async () => {
      await service.findAll(TENANT, SCHOOL_A_FROM_MIXED_ROLES);
      expect(
        prisma.counseling_sessions.findMany.mock.calls[0][0].where.students,
      ).toEqual({
        tenant_id: TENANT,
        organization_id: { in: ['school-a'] },
      });
    });

    it('applies every filter', async () => {
      await service.findAll(TENANT, TENANT_WIDE, {
        studentId: 'stu-1',
        counselorId: 'c-1',
        sessionType: 'academic',
        status: 'scheduled',
        startDate: '2026-06-01',
        endDate: '2026-06-30',
      });
      const where = prisma.counseling_sessions.findMany.mock.calls[0][0].where;
      expect(where).toMatchObject({
        tenant_id: TENANT,
        student_id: 'stu-1',
        counselor_id: 'c-1',
        session_type: 'academic',
        status: 'scheduled',
      });
      expect(where.session_date.gte.toISOString()).toBe(
        '2026-06-01T00:00:00.000Z',
      );
      expect(where.session_date.lte.toISOString()).toBe(
        '2026-06-30T00:00:00.000Z',
      );
    });

    it('works with no filters and maps students', async () => {
      const res = await service.findAll(TENANT, TENANT_WIDE);
      expect(
        prisma.counseling_sessions.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: TENANT,
        students: { tenant_id: TENANT },
      });
      expect(res.data[0].student?.first_name).toBe('Ada');
    });

    it('supports a start-only date range', async () => {
      await service.findAll(TENANT, TENANT_WIDE, {
        startDate: '2026-06-01',
      });
      const where = prisma.counseling_sessions.findMany.mock.calls[0][0].where;
      expect(where.session_date.gte).toBeDefined();
      expect(where.session_date.lte).toBeUndefined();
    });

    it('supports an end-only date range', async () => {
      await service.findAll(TENANT, TENANT_WIDE, {
        endDate: '2026-06-30',
      });
      const where = prisma.counseling_sessions.findMany.mock.calls[0][0].where;
      expect(where.session_date.gte).toBeUndefined();
      expect(where.session_date.lte).toBeDefined();
    });

    it('returns a null student when none matches the join', async () => {
      prisma.students.findMany.mockResolvedValueOnce([]);
      const res = await service.findAll(TENANT, TENANT_WIDE);
      expect(res.data[0].student).toBeNull();
    });
  });

  describe('findByStudent / upcomingForCounselor', () => {
    it('findByStudent scopes by tenant + student', async () => {
      await service.findByStudent(TENANT, TENANT_WIDE, 'stu-1');
      expect(
        prisma.counseling_sessions.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: TENANT,
        students: { tenant_id: TENANT },
        student_id: 'stu-1',
      });
    });

    it('upcomingForCounselor filters scheduled + future', async () => {
      await service.upcomingForCounselor(TENANT, TENANT_WIDE, 'c-1');
      const where = prisma.counseling_sessions.findMany.mock.calls[0][0].where;
      expect(where.counselor_id).toBe('c-1');
      expect(where.status).toBe('scheduled');
      expect(where.session_date.gte).toBeDefined();
    });
  });

  describe('update', () => {
    it('throws NotFound when the session is absent', async () => {
      prisma.counseling_sessions.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.update(TENANT, 's-x', { notes: 'No resurrection W008' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects reassigning to a counselor outside the caller tenant (404, no update)', async () => {
      prisma.staff.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.update(TENANT, 's-1', { counselor_id: 'foreign-c' }),
      ).rejects.toThrow('Staff member not found');
      expect(prisma.staff.findFirst.mock.calls[0][0].where).toEqual({
        id: 'foreign-c',
        tenant_id: TENANT,
        deleted_at: null,
      });
      expect(prisma.counseling_sessions.update).not.toHaveBeenCalled();
    });

    it('verifies a reassigned counselor against the tenant before updating', async () => {
      await service.update(TENANT, 's-1', { counselor_id: 'c-1' });
      expect(prisma.staff.findFirst.mock.calls[0][0].where).toEqual({
        id: 'c-1',
        tenant_id: TENANT,
        deleted_at: null,
      });
      const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
      expect(data.counselor_id).toBe('c-1');
    });

    it('skips the staff check when no counselor is in the patch', async () => {
      await service.update(TENANT, 's-1', { notes: 'Preserved edit W008' });
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
      // The write itself carries the tenant predicate (INV-TENANCY-001).
      expect(prisma.counseling_sessions.update.mock.calls[0][0].where).toEqual({
        id: 's-1',
        tenant_id: TENANT,
      });
    });

    it('assigns only defined fields and normalises aliases', async () => {
      await service.update(TENANT, 's-1', {
        type: 'career',
        summary: 'New summary',
        is_confidential: false,
        session_date: '2026-07-01',
        session_time: '08:00',
        follow_up_date: '2026-07-15',
      });
      const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
      expect(data.session_type).toBe('career');
      expect(data.reason).toBe('New summary');
      expect(data.confidential).toBe(false);
      expect(data).not.toHaveProperty('status');
      expect(data.session_date.toISOString()).toBe('2026-07-01T00:00:00.000Z');
      expect(data.session_time.toISOString()).toBe('1970-01-01T08:00:00.000Z');
      expect(data.follow_up_date.toISOString()).toBe(
        '2026-07-15T00:00:00.000Z',
      );
      expect('notes' in data).toBe(false);
    });

    it('patches a single non-date field without touching dates', async () => {
      await service.update(TENANT, 's-1', { notes: 'Just a note' });
      const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
      expect(data.notes).toBe('Just a note');
      expect('session_date' in data).toBe(false);
      expect('session_time' in data).toBe(false);
      expect('follow_up_date' in data).toBe(false);
    });
  });

  describe('getStatistics', () => {
    it('aggregates totals, byType, completed and upcoming', async () => {
      const future = new Date('2999-01-01T00:00:00.000Z');
      const past = new Date('2000-01-01T00:00:00.000Z');
      prisma.counseling_sessions.findMany.mockResolvedValueOnce([
        { session_type: 'academic', status: 'scheduled', session_date: future },
        { session_type: 'academic', status: 'completed', session_date: past },
        { session_type: null, status: 'scheduled', session_date: past },
      ]);
      const stats = await service.getStatistics(TENANT, TENANT_WIDE, 'c-1');
      expect(
        prisma.counseling_sessions.findMany.mock.calls[0][0].where.counselor_id,
      ).toBe('c-1');
      expect(stats.totalSessions).toBe(3);
      expect(stats.completedSessions).toBe(1);
      expect(stats.upcoming).toBe(1);
      expect(stats.byType).toEqual({ academic: 2, unspecified: 1 });
    });

    it('omits the counselor filter when not given', async () => {
      prisma.counseling_sessions.findMany.mockResolvedValueOnce([]);
      const stats = await service.getStatistics(TENANT, TENANT_WIDE);
      expect(
        prisma.counseling_sessions.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: TENANT,
        students: { tenant_id: TENANT },
      });
      expect(stats).toEqual({
        totalSessions: 0,
        completedSessions: 0,
        byType: {},
        upcoming: 0,
      });
    });
  });
});
