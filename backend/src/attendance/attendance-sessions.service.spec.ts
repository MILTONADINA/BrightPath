import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AttendanceSessionsService } from './attendance-sessions.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AttendanceSessionsService', () => {
  let service: AttendanceSessionsService;

  const prisma = {
    profiles: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    attendance_records: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    attendance_entries: {
      groupBy: jest.fn(),
    },
    class_sections: {
      findFirst: jest.fn(),
    },
    classes: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceSessionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AttendanceSessionsService);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.profiles.findMany.mockResolvedValue([]);
    prisma.attendance_records.findFirst.mockResolvedValue(null);
  });

  afterEach(() => jest.clearAllMocks());

  describe('listSessions', () => {
    it('maps tenant-scoped attendance_records into the session shape', async () => {
      prisma.attendance_records.findMany.mockResolvedValue([
        {
          id: 'rec-1',
          date: new Date('2026-03-20T00:00:00Z'),
          created_at: new Date('2026-03-20T08:00:00Z'),
          marked_by: 'teacher-1',
          classes: { id: 'class-1', name: 'Grade 5A' },
          attendance_entries: [
            { status: 'present' },
            { status: 'absent' },
            { status: 'present' },
          ],
        },
      ]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'teacher-1', full_name: 'Ada Lovelace' },
      ]);

      const result = await service.listSessions('user-1', 10);

      expect(prisma.attendance_records.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1' },
          take: 10,
          orderBy: { date: 'desc' },
        }),
      );
      expect(result).toEqual([
        {
          id: 'rec-1',
          date: '2026-03-20T00:00:00.000Z',
          session_type: null,
          created_at: '2026-03-20T08:00:00.000Z',
          class_sections: { id: 'class-1', name: 'Grade 5A' },
          courses: null,
          profiles: { full_name: 'Ada Lovelace' },
          attendance_records: [
            { status: 'present' },
            { status: 'absent' },
            { status: 'present' },
          ],
        },
      ]);
    });

    it('clamps limit to [1,100] and tolerates a missing class/profile', async () => {
      prisma.attendance_records.findMany.mockResolvedValue([
        {
          id: 'rec-2',
          date: new Date('2026-03-21T00:00:00Z'),
          created_at: new Date('2026-03-21T08:00:00Z'),
          marked_by: 'teacher-x',
          classes: null,
          attendance_entries: [],
        },
      ]);

      const result = await service.listSessions('user-1', 9999);
      expect(prisma.attendance_records.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
      expect(result[0].class_sections).toBeNull();
      expect(result[0].profiles).toEqual({ full_name: null });
    });

    it('rejects a user with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(service.listSessions('user-1', 10)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('createSession', () => {
    it('resolves the section to its classes.id and stamps tenant + marker', async () => {
      prisma.class_sections.findFirst.mockResolvedValue({
        id: 'sec-1',
        name: 'Stream A',
        class_id: 'class-1',
      });
      prisma.classes.findFirst.mockResolvedValue({ id: 'class-1' });
      prisma.attendance_records.create.mockResolvedValue({
        id: 'rec-new',
        date: new Date('2026-03-20T00:00:00Z'),
        created_at: new Date('2026-03-20T08:00:00Z'),
      });
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'user-1', full_name: 'Marker' },
      ]);

      const result = await service.createSession(
        'user-1',
        'sec-1',
        '2026-03-20',
      );

      expect(prisma.attendance_records.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          class_id: 'class-1',
          tenant_id: 'tenant-1',
          marked_by: 'user-1',
        }),
      });
      const created = prisma.attendance_records.create.mock.calls[0][0].data;
      expect((created.date as Date).toISOString()).toBe(
        '2026-03-20T00:00:00.000Z',
      );
      expect(result).toMatchObject({
        id: 'rec-new',
        class_sections: { id: 'sec-1', name: 'Stream A' },
        profiles: { full_name: 'Marker' },
        attendance_records: [],
      });
    });

    it('is idempotent: returns the existing session on a re-submit instead of a duplicate create', async () => {
      prisma.class_sections.findFirst.mockResolvedValue({
        id: 'sec-1',
        name: 'Stream A',
        class_id: 'class-1',
      });
      prisma.classes.findFirst.mockResolvedValue({ id: 'class-1' });
      prisma.attendance_records.findFirst.mockResolvedValue({
        id: 'rec-existing',
        date: new Date('2026-03-20T00:00:00Z'),
        created_at: new Date('2026-03-20T07:00:00Z'),
        marked_by: 'teacher-1',
        attendance_entries: [{ status: 'present' }, { status: 'absent' }],
      });
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'teacher-1', full_name: 'Ada Lovelace' },
      ]);

      const result = await service.createSession(
        'user-1',
        'sec-1',
        '2026-03-20',
      );

      expect(prisma.attendance_records.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            class_id: 'class-1',
            date: new Date('2026-03-20T00:00:00Z'),
          },
        }),
      );
      expect(prisma.attendance_records.create).not.toHaveBeenCalled();
      expect(result).toMatchObject({
        id: 'rec-existing',
        class_sections: { id: 'sec-1', name: 'Stream A' },
        profiles: { full_name: 'Ada Lovelace' },
        attendance_records: [{ status: 'present' }, { status: 'absent' }],
      });
    });

    it('rejects a class section outside the caller tenant', async () => {
      prisma.class_sections.findFirst.mockResolvedValue(null);
      await expect(
        service.createSession('user-1', 'sec-x', '2026-03-20'),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.attendance_records.create).not.toHaveBeenCalled();
    });

    it('falls back to the section id when class_id is null and guards it', async () => {
      prisma.class_sections.findFirst.mockResolvedValue({
        id: 'sec-2',
        name: 'Standalone',
        class_id: null,
      });
      prisma.classes.findFirst.mockResolvedValue(null); // not a real class
      await expect(
        service.createSession('user-1', 'sec-2', '2026-03-20'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('weeklySummary', () => {
    it('aggregates the last 7 days of entries into AttendanceSummaryData', async () => {
      prisma.attendance_entries.groupBy.mockResolvedValue([
        { status: 'present', _count: { status: 8 } },
        { status: 'absent', _count: { status: 1 } },
        { status: 'late', _count: { status: 1 } },
      ]);

      const result = await service.weeklySummary('user-1');

      expect(prisma.attendance_entries.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
      expect(result).toEqual({
        totalRecords: 10,
        totalPresent: 8,
        totalAbsent: 1,
        totalLate: 1,
        attendanceRate: 80,
      });
    });

    it('returns a 0 rate when there are no entries', async () => {
      prisma.attendance_entries.groupBy.mockResolvedValue([]);
      const result = await service.weeklySummary('user-1');
      expect(result).toEqual({
        totalRecords: 0,
        totalPresent: 0,
        totalAbsent: 0,
        totalLate: 0,
        attendanceRate: 0,
      });
    });
  });
});
