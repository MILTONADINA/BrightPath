import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { AttendanceMarkService } from './attendance-mark.service';
import { AttendanceBulkService } from './attendance-bulk.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';

describe('AttendanceMarkService', () => {
  let service: AttendanceMarkService;
  let prisma: any;
  let audit: { log: jest.Mock };
  let notify: { notifyAbsence: jest.Mock };

  beforeEach(async () => {
    prisma = {
      student_enrollments: { findMany: jest.fn() },
      profiles: { findUnique: jest.fn() },
      attendance_records: {
        findUnique: jest.fn(),
        create: jest.fn(),
        upsert: jest.fn(),
      },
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
        AttendanceMarkService,
        AttendanceBulkService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: NotificationService, useValue: notify },
      ],
    }).compile();

    service = module.get(AttendanceMarkService);
  });

  describe('markBulkAttendance', () => {
    const setupHappyPath = () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
        { student_id: 's2' },
      ]);
      prisma.attendance_records.upsert.mockResolvedValue({ id: 'rec-1' });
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

    it('upserts the attendance record on the unique class+date key (R8-27)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
      ]);
      prisma.attendance_records.upsert.mockResolvedValue({ id: 'rec-new' });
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

      // Race-safe: a single upsert on the @@unique key (no read-then-create),
      // and the legacy findUnique/create pair is no longer used.
      expect(prisma.attendance_records.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id_class_id_date: expect.objectContaining({
              tenant_id: 'tenant-1',
              class_id: 'class-1',
            }),
          },
          create: expect.objectContaining({
            tenant_id: 'tenant-1',
            class_id: 'class-1',
            marked_by: 'user-1',
            status: 'completed',
          }),
          update: {},
        }),
      );
      expect(prisma.attendance_records.create).not.toHaveBeenCalled();
      expect(prisma.attendance_records.findUnique).not.toHaveBeenCalled();
    });

    it('reuses the existing record on a concurrent re-submit (upsert idempotency)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
      ]);
      // upsert always resolves to the same row id regardless of who wins the race
      prisma.attendance_records.upsert.mockResolvedValue({ id: 'rec-shared' });
      prisma.attendance_entries.findMany
        .mockResolvedValue([])
        .mockResolvedValue([{ id: 'e1' }]);
      prisma.attendance_entries.createMany.mockResolvedValue({ count: 1 });

      const r1 = service.markBulkAttendance(
        'user-1',
        'class-1',
        new Date('2026-04-01'),
        ['s1'],
        'present',
      );
      const r2 = service.markBulkAttendance(
        'user-2',
        'class-1',
        new Date('2026-04-01'),
        ['s1'],
        'present',
      );
      await expect(Promise.all([r1, r2])).resolves.toBeDefined();
      // Both writers resolved to the shared record id — no P2002 thrown.
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({ resourceId: 'rec-shared' }),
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
