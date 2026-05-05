import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { AttendanceBulkService } from './attendance-bulk.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import { DomainException } from '../common/errors/domain.exception';

describe('AttendanceBulkService', () => {
  let service: AttendanceBulkService;
  let prisma: any;
  let audit: { log: jest.Mock };
  let notify: { notifyAbsence: jest.Mock };

  beforeEach(async () => {
    prisma = {
      student_enrollments: { findMany: jest.fn() },
      profiles: { findUnique: jest.fn() },
      attendance_records: { findUnique: jest.fn(), create: jest.fn() },
      attendance_entries: {
        findMany: jest.fn(),
        update: jest.fn(),
        createMany: jest.fn(),
      },
      students: { findMany: jest.fn() },
      $transaction: jest.fn().mockImplementation(async (cb: any) =>
        cb({
          attendance_entries: {
            findMany: prisma.attendance_entries.findMany,
            update: prisma.attendance_entries.update,
            createMany: prisma.attendance_entries.createMany,
          },
        }),
      ),
    };
    audit = { log: jest.fn() };
    notify = { notifyAbsence: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceBulkService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: NotificationService, useValue: notify },
      ],
    }).compile();

    service = module.get(AttendanceBulkService);
  });

  describe('validateStudentEnrollments', () => {
    it('returns immediately for empty input', async () => {
      await expect(
        service.validateStudentEnrollments([], 'class-1', 'tenant-1'),
      ).resolves.toBeUndefined();
      expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    });

    it('passes when all students are enrolled', async () => {
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
        { student_id: 's2' },
      ]);
      await expect(
        service.validateStudentEnrollments(['s1', 's2'], 'class-1', 'tenant-1'),
      ).resolves.toBeUndefined();
    });

    it('throws DomainException listing missing student ids', async () => {
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
      ]);
      await expect(
        service.validateStudentEnrollments(
          ['s1', 's2', 's3'],
          'class-1',
          'tenant-1',
        ),
      ).rejects.toThrow(DomainException);
    });

    it('queries with tenant + class scope and active enrolment status', async () => {
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
      ]);
      await service.validateStudentEnrollments(['s1'], 'class-1', 'tenant-1');
      expect(prisma.student_enrollments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            student_id: { in: ['s1'] },
            class_section_id: 'class-1',
            tenant_id: 'tenant-1',
            status: 'enrolled',
            deleted_at: null,
          }),
          take: 500,
        }),
      );
    });
  });

  describe('bulkUpsertEntries', () => {
    it('returns [] when given empty data', async () => {
      const result = await service.bulkUpsertEntries([], 'tenant-1');
      expect(result).toEqual([]);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('creates new entries when none exist for the keys', async () => {
      prisma.attendance_entries.findMany
        .mockResolvedValueOnce([]) // first call inside tx — existing
        .mockResolvedValueOnce([{ id: 'e1' }, { id: 'e2' }]); // second — return
      prisma.attendance_entries.createMany.mockResolvedValue({ count: 2 });

      const data = [
        {
          attendance_record_id: 'r1',
          student_id: 's1',
          status: 'present',
          tenant_id: 'tenant-1',
        },
        {
          attendance_record_id: 'r1',
          student_id: 's2',
          status: 'present',
          tenant_id: 'tenant-1',
        },
      ] as any;
      const result = await service.bulkUpsertEntries(data, 'tenant-1');

      expect(prisma.attendance_entries.createMany).toHaveBeenCalled();
      expect(prisma.attendance_entries.update).not.toHaveBeenCalled();
      expect(result).toHaveLength(2);
    });

    it('updates existing entries when found', async () => {
      const existing = [
        { id: 'e1', attendance_record_id: 'r1', student_id: 's1' },
      ];
      prisma.attendance_entries.findMany
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(existing);
      prisma.attendance_entries.update.mockResolvedValue(existing[0]);

      const data = [
        {
          attendance_record_id: 'r1',
          student_id: 's1',
          status: 'present',
          tenant_id: 'tenant-1',
        },
      ] as any;
      await service.bulkUpsertEntries(data, 'tenant-1');

      expect(prisma.attendance_entries.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'e1' } }),
      );
      expect(prisma.attendance_entries.createMany).not.toHaveBeenCalled();
    });

    it('partitions data into update and create batches', async () => {
      const existing = [
        { id: 'e1', attendance_record_id: 'r1', student_id: 's1' },
      ];
      prisma.attendance_entries.findMany
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce([]);
      prisma.attendance_entries.update.mockResolvedValue(existing[0]);
      prisma.attendance_entries.createMany.mockResolvedValue({ count: 1 });

      const data = [
        {
          attendance_record_id: 'r1',
          student_id: 's1',
          status: 'present',
          tenant_id: 'tenant-1',
        },
        {
          attendance_record_id: 'r1',
          student_id: 's2',
          status: 'present',
          tenant_id: 'tenant-1',
        },
      ] as any;
      await service.bulkUpsertEntries(data, 'tenant-1');

      expect(prisma.attendance_entries.update).toHaveBeenCalledTimes(1);
      expect(prisma.attendance_entries.createMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('markBulkAttendance', () => {
    const setupHappyPath = () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
        { student_id: 's2' },
      ]);
      prisma.attendance_records.findUnique.mockResolvedValue({ id: 'rec-1' });
      prisma.attendance_entries.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: 'e1' }, { id: 'e2' }]);
      prisma.attendance_entries.createMany.mockResolvedValue({ count: 2 });
    };

    it('rejects when profile not found', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.markBulkAttendance(
          'user-1',
          'class-1',
          new Date(),
          ['s1'],
          'present',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('rejects when profile has no tenant_id', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(
        service.markBulkAttendance(
          'user-1',
          'class-1',
          new Date(),
          ['s1'],
          'present',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('creates a new attendance record when none exists', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
      ]);
      prisma.attendance_records.findUnique.mockResolvedValue(null);
      prisma.attendance_records.create.mockResolvedValue({ id: 'rec-new' });
      prisma.attendance_entries.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: 'e1' }]);
      prisma.attendance_entries.createMany.mockResolvedValue({ count: 1 });

      await service.markBulkAttendance(
        'user-1',
        'class-1',
        new Date('2026-04-01'),
        ['s1'],
        'present',
      );

      expect(prisma.attendance_records.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 'tenant-1',
            class_id: 'class-1',
            marked_by: 'user-1',
            status: 'completed',
          }),
        }),
      );
    });

    it('writes an audit log entry on success', async () => {
      setupHappyPath();
      await service.markBulkAttendance(
        'user-1',
        'class-1',
        new Date('2026-04-01'),
        ['s1', 's2'],
        'present',
      );
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 'tenant-1',
          userId: 'user-1',
          action: 'CREATE',
          resourceType: 'BulkAttendance',
          resourceId: 'rec-1',
          changes: expect.objectContaining({ studentCount: 2 }),
        }),
      );
    });

    it('does not call notifyAbsence when status is not "absent"', async () => {
      setupHappyPath();
      await service.markBulkAttendance(
        'user-1',
        'class-1',
        new Date(),
        ['s1', 's2'],
        'present',
      );
      // The IIFE only runs when status === 'absent'
      // Wait a tick to ensure any stray fire-and-forget would resolve.
      await new Promise((r) => setImmediate(r));
      expect(notify.notifyAbsence).not.toHaveBeenCalled();
    });

    it('triggers notifyAbsence for absent students with their names', async () => {
      setupHappyPath();
      prisma.students.findMany.mockResolvedValue([
        { id: 's1', first_name: 'Ada', last_name: 'Lovelace' },
        { id: 's2', first_name: 'Grace', last_name: 'Hopper' },
      ]);

      await service.markBulkAttendance(
        'user-1',
        'class-1',
        new Date('2026-04-01'),
        ['s1', 's2'],
        'absent',
      );
      // The IIFE is fire-and-forget; allow the microtask queue to drain.
      await new Promise((r) => setImmediate(r));

      expect(notify.notifyAbsence).toHaveBeenCalledTimes(2);
      expect(notify.notifyAbsence).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        expect.objectContaining({ studentName: 'Ada Lovelace' }),
      );
      expect(notify.notifyAbsence).toHaveBeenCalledWith(
        's2',
        'tenant-1',
        expect.objectContaining({ studentName: 'Grace Hopper' }),
      );
    });

    it('skips notifyAbsence for students whose names cannot be found', async () => {
      setupHappyPath();
      // Only s1 in the result, s2 is missing
      prisma.students.findMany.mockResolvedValue([
        { id: 's1', first_name: 'Ada', last_name: 'Lovelace' },
      ]);

      await service.markBulkAttendance(
        'user-1',
        'class-1',
        new Date(),
        ['s1', 's2'],
        'absent',
      );
      await new Promise((r) => setImmediate(r));

      expect(notify.notifyAbsence).toHaveBeenCalledTimes(1);
      expect(notify.notifyAbsence).toHaveBeenCalledWith(
        's1',
        'tenant-1',
        expect.any(Object),
      );
    });

    it('survives a notifyAbsence rejection without crashing', async () => {
      setupHappyPath();
      prisma.students.findMany.mockResolvedValue([
        { id: 's1', first_name: 'Ada', last_name: 'Lovelace' },
      ]);
      notify.notifyAbsence.mockRejectedValueOnce(
        new Error('SMS provider down'),
      );

      // Should not throw — Promise.allSettled handles the rejection.
      await expect(
        service.markBulkAttendance(
          'user-1',
          'class-1',
          new Date(),
          ['s1'],
          'absent',
        ),
      ).resolves.toBeDefined();
      await new Promise((r) => setImmediate(r));
      expect(notify.notifyAbsence).toHaveBeenCalled();
    });

    it('survives a students.findMany rejection inside the IIFE', async () => {
      setupHappyPath();
      prisma.students.findMany.mockRejectedValueOnce(new Error('db hiccup'));

      await expect(
        service.markBulkAttendance(
          'user-1',
          'class-1',
          new Date(),
          ['s1'],
          'absent',
        ),
      ).resolves.toBeDefined();
      await new Promise((r) => setImmediate(r));
      // notifyAbsence never called because we never resolved students.
      expect(notify.notifyAbsence).not.toHaveBeenCalled();
    });
  });
});
