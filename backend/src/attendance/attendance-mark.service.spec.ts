import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { AttendanceMarkService } from './attendance-mark.service';
import { AttendanceBulkService } from './attendance-bulk.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import { createAttendanceMarkAuthorization } from './attendance-mark-authorization.helper';
import * as bulkPolicy from './attendance-bulk-policy.helper';
import * as guardianNoticePolicy from './attendance-guardian-notice-policy.helper';

describe('AttendanceMarkService', () => {
  let service: AttendanceMarkService;
  let prisma: any;
  let audit: { log: jest.Mock };
  let notify: { notifyAbsence: jest.Mock };

  beforeEach(async () => {
    prisma = {
      student_enrollments: { findMany: jest.fn() },
      // validateStudentEnrollments resolves the class's sections first (classId
      // is a classes.id; enrollments key on class_section_id). Default: one
      // section so the enrollment lookup runs.
      class_sections: {
        findMany: jest.fn().mockResolvedValue([{ id: 'sec-1' }]),
      },
      // Object-level authz (assertCanMarkClass): default to the caller being an
      // assigned SUBJECT teacher of the class so the happy path proceeds; the
      // ownership tests override to null (not assigned).
      class_subjects: {
        findFirst: jest.fn().mockResolvedValue({ id: 'cs-1' }),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          class_teacher_id: null,
          organization_id: 'organization-1',
        }),
      },
      profiles: { findUnique: jest.fn() },
      // R113-37: markBulkAttendance now rejects a day that is future on the
      // TENANT's calendar (assertNotFutureTenantDay → resolveTenantLocalDate),
      // so the tenant's IANA zone has to resolve. EAT is the schema default.
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      attendance_records: {
        findUnique: jest.fn(),
        create: jest.fn(),
        upsert: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        // R16-01: bulkUpsertEntries FK-guards the referenced record; echo the
        // requested ids back (all owned) so the mark path reaches the write.
        findMany: jest.fn().mockImplementation(({ where }: any) => {
          const ids = where.id?.in ?? [];
          return Promise.resolve(ids.map((id: string) => ({ id })));
        }),
      },
      attendance_entries: {
        findMany: jest.fn(),
        update: jest.fn(),
        upsert: jest.fn(),
      },
      // R16-01: echo student ids back (all owned) for the entry FK guard.
      students: {
        findMany: jest.fn().mockImplementation(({ where }: any) => {
          const ids = where.id?.in ?? [];
          return Promise.resolve(ids.map((id: string) => ({ id })));
        }),
      },
      // Absence notifications resolve recipients via guardians, NOT the student.
      // Default to no guardian links; the notification tests override this.
      student_guardians: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest.fn().mockImplementation(async (cb: any) =>
        cb({
          classes: prisma.classes,
          class_sections: prisma.class_sections,
          class_subjects: prisma.class_subjects,
          staff: prisma.staff,
          student_enrollments: prisma.student_enrollments,
          attendance_records: {
            upsert: prisma.attendance_records.upsert,
            findMany: jest.fn().mockImplementation(({ where }: any) =>
              (where.id?.in ?? []).map((id: string) => ({
                id,
                // FR-016: the register's resolved school leaf.
                organization_id: 'organization-1',
                status: 'draft',
                updated_at: new Date('2026-08-24T07:00:00.000Z'),
              })),
            ),
            updateMany: prisma.attendance_records.updateMany,
          },
          attendance_entries: {
            findMany: prisma.attendance_entries.findMany,
            update: prisma.attendance_entries.update,
            upsert: prisma.attendance_entries.upsert,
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

  let bulkPolicySpy: jest.SpyInstance;

  beforeEach(() => {
    // Existing commit-logic specs run against a school that approved bulk
    // marking (BP-ATTENDANCE-BULK-001). The refusal path is covered below.
    bulkPolicySpy = jest
      .spyOn(bulkPolicy, 'isAttendanceBulkMarkingApproved')
      .mockReturnValue(true);
  });

  // FR-002 / LB-08 (BP-ATTENDANCE-CAPTURE-001): guardian absence notices are
  // denied by default. The fan-out specs below exercise the recipient logic a
  // future approved notice source would use; they opt in explicitly.
  let noticeSpy: jest.SpyInstance | undefined;
  const approveGuardianNotice = () => {
    noticeSpy = jest
      .spyOn(guardianNoticePolicy, 'isAttendanceGuardianAbsenceNoticeApproved')
      .mockReturnValue(true);
  };

  afterEach(() => {
    bulkPolicySpy.mockRestore();
    noticeSpy?.mockRestore();
    noticeSpy = undefined;
  });

  describe('markBulkAttendance', () => {
    const authorization = (
      userId = 'user-1',
      role = 'teacher',
      organizationId: string | null = null,
    ) =>
      createAttendanceMarkAuthorization({
        userId,
        tenantId: 'tenant-1',
        authorizedRoleRows: [{ role, organization_id: organizationId }],
        organizationScope: organizationId
          ? { tenantWide: false, organizationIds: [organizationId] }
          : { tenantWide: true, organizationIds: [] },
      });

    const setupHappyPath = () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
        { student_id: 's2' },
      ]);
      prisma.attendance_records.upsert.mockResolvedValue({
        id: 'rec-1',
        organization_id: 'organization-1',
      });
      prisma.attendance_entries.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValue([{ id: 'e1' }, { id: 'e2' }]);
      // R9-11: bulkUpsertEntries now upserts each new entry on the
      // @@unique([attendance_record_id, student_id]) key instead of createMany.
      prisma.attendance_entries.upsert.mockResolvedValue({ id: 'e1' });
    };

    it('rejects a forged authorization object before any database read', async () => {
      await expect(
        service.markBulkAttendance(
          {
            userId: 'user-1',
            tenantId: 'tenant-1',
            authorizedRoleRows: [{ role: 'teacher', organization_id: null }],
            organizationScope: { tenantWide: true, organizationIds: [] },
          } as any,
          'class-1',
          new Date(),
          ['s1'],
          'present',
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.classes.findFirst).not.toHaveBeenCalled();
    });

    it('rejects even a frozen clone that copied the private brand', async () => {
      const copiedBrand = Object.freeze({
        ...authorization(),
        userId: 'forged-user',
      });

      await expect(
        service.markBulkAttendance(
          copiedBrand,
          'class-1',
          new Date(),
          ['s1'],
          'present',
        ),
      ).rejects.toThrow('Trusted attendance authorization is required');
      expect(prisma.classes.findFirst).not.toHaveBeenCalled();
    });

    it('uses the immutable authorization snapshot without profile or role rereads', async () => {
      setupHappyPath();
      await service.markBulkAttendance(
        authorization(),
        'class-1',
        new Date('2026-04-01'),
        ['s1'],
        'present',
      );

      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    });

    /**
     * R113-37: the only "not in the future" bound used to be the DTO's
     * @IsReasonableDate, which compares against UTC-today — the wrong calendar
     * for an African tenant. Widening it to +1 UTC day (so the Flutter client's
     * correct tenant-local today is no longer 400'd and dropped) is only safe
     * because the exact tenant-calendar bound is enforced HERE, before any row
     * is written and before absence push/SMS fans out to guardians.
     */
    it('rejects a day that is future on the tenant calendar, before any write', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      // +5 days is future in every timezone on earth (max real offset ±14h).
      const future = new Date();
      future.setUTCDate(future.getUTCDate() + 5);
      future.setUTCHours(0, 0, 0, 0);

      await expect(
        service.markBulkAttendance(
          authorization(),
          'class-1',
          future,
          ['s1'],
          'absent',
        ),
      ).rejects.toThrow('Attendance cannot be marked for a future date');

      // Guard runs before authz, before the roster write and before the fan-out.
      expect(prisma.attendance_records.upsert).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.upsert).not.toHaveBeenCalled();
      expect(notify.notifyAbsence).not.toHaveBeenCalled();
      expect(audit.log).not.toHaveBeenCalled();
      // The tenant's own zone is what was consulted — not the server's.
      expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
        where: { id: 'tenant-1' },
        select: { timezone: true },
      });
    });

    it('rejects a plain teacher NOT assigned to the class (object-level authz)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      // Not the homeroom teacher (no class_teacher_id match) and not a subject
      // teacher of the class → cannot mark it.
      prisma.class_sections.findMany.mockResolvedValue([
        { id: 'sec-1', class_teacher_id: 'other-teacher' },
      ]);
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      await expect(
        service.markBulkAttendance(
          authorization('teacher-B'),
          'class-1',
          new Date(),
          ['s1'],
          'absent',
        ),
      ).rejects.toThrow(ForbiddenException);
      // rejected before any enrollment/record write
      expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
      expect(prisma.attendance_records.upsert).not.toHaveBeenCalled();
    });

    it('allows a privileged role (admin) even when not assigned to the class', async () => {
      setupHappyPath();
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: null },
      ]);
      prisma.class_sections.findMany.mockResolvedValue([
        { id: 'sec-1', class_teacher_id: 'other' },
      ]);
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      await expect(
        service.markBulkAttendance(
          authorization('admin-1', 'admin'),
          'class-1',
          new Date(),
          ['s1', 's2'],
          'present',
        ),
      ).resolves.toBeDefined();
    });

    it("allows the class's homeroom teacher (class_teacher_id) with no subject row", async () => {
      setupHappyPath();
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-home-tag' });
      prisma.classes.findFirst.mockResolvedValue({
        class_teacher_id: 'staff-home-tag',
        organization_id: 'organization-1',
      });
      prisma.class_sections.findMany.mockResolvedValue([
        { id: 'sec-1', class_teacher_id: 'staff-home-tag' },
      ]);
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      await expect(
        service.markBulkAttendance(
          authorization(),
          'class-1',
          new Date(),
          ['s1', 's2'],
          'present',
        ),
      ).resolves.toBeDefined();
    });

    it('fails when a same-school teacher assignment is removed before the transactional proof', async () => {
      setupHappyPath();
      prisma.class_subjects.findFirst
        .mockResolvedValueOnce({ id: 'assignment-before-transaction' })
        .mockResolvedValueOnce(null);

      await expect(
        service.markBulkAttendance(
          authorization(),
          'class-1',
          new Date('2026-04-01'),
          ['s1'],
          'present',
        ),
      ).rejects.toThrow('only mark attendance for a class you are assigned to');
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
      expect(prisma.attendance_records.upsert).not.toHaveBeenCalled();
      expect(audit.log).not.toHaveBeenCalled();
    });

    it('authorizes enrollment on the captured attendance day inside the serializable commit', async () => {
      setupHappyPath();
      const capturedDay = new Date('2026-02-10T00:00:00.000Z');

      await service.markBulkAttendance(
        authorization(),
        'class-1',
        capturedDay,
        ['s1'],
        'present',
      );

      expect(prisma.student_enrollments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            enrollment_date: { lte: capturedDay },
            OR: [
              { completion_date: null },
              { completion_date: { gte: capturedDay } },
            ],
            AND: [
              {
                OR: [
                  { deleted_at: null },
                  { deleted_at: { gte: capturedDay } },
                ],
              },
            ],
          }),
        }),
      );
      expect(
        prisma.student_enrollments.findMany.mock.calls[0][0].where,
      ).not.toHaveProperty('status');
      expect(prisma.$transaction.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.student_enrollments.findMany.mock.invocationCallOrder[0],
      );
    });

    it('upserts a draft record and completes it only after every entry', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
      ]);
      prisma.attendance_records.upsert.mockResolvedValue({
        id: 'rec-new',
        organization_id: 'organization-1',
      });
      prisma.attendance_entries.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: 'e1' }]);
      prisma.attendance_entries.upsert.mockResolvedValue({ id: 'e1' });

      await service.markBulkAttendance(
        authorization(),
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
            status: 'draft',
          }),
          update: {},
        }),
      );
      expect(prisma.attendance_records.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'rec-new',
          tenant_id: 'tenant-1',
          organization_id: 'organization-1',
        },
        data: expect.objectContaining({
          status: 'completed',
          marked_by: 'user-1',
        }),
      });
      expect(prisma.attendance_records.create).not.toHaveBeenCalled();
      expect(prisma.attendance_records.findUnique).not.toHaveBeenCalled();
    });

    it('reuses the existing record on a re-submit, and refuses to overwrite its marks', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
      ]);
      // upsert always resolves to the same row id regardless of who wins the race
      prisma.attendance_records.upsert.mockResolvedValue({
        id: 'rec-shared',
        organization_id: 'organization-1',
      });
      prisma.attendance_entries.upsert.mockResolvedValue({ id: 'e1' });

      // First submit: nothing marked yet, so the bulk mark commits.
      prisma.attendance_entries.findMany.mockResolvedValue([]);
      await service.markBulkAttendance(
        authorization(),
        'class-1',
        new Date('2026-04-01'),
        ['s1'],
        'present',
      );
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({ resourceId: 'rec-shared' }),
      );

      // Second submit of the same register: s1 is now marked, so it is refused.
      audit.log.mockClear();
      prisma.attendance_entries.findMany.mockResolvedValue([
        { student_id: 's1', status: 'present' },
      ]);
      await expect(
        service.markBulkAttendance(
          authorization('user-2'),
          'class-1',
          new Date('2026-04-01'),
          ['s1'],
          'present',
        ),
      ).rejects.toMatchObject({ code: 'ATTENDANCE.BULK.ALREADY_MARKED' });
      expect(audit.log).not.toHaveBeenCalled();
    });

    it('writes an audit log entry on success', async () => {
      setupHappyPath();
      await service.markBulkAttendance(
        authorization(),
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
        authorization(),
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

    it('FR-002: with no approved notice source an absent mark notifies nobody', async () => {
      setupHappyPath();
      prisma.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's1',
          guardians: { user_id: 'guardian-user-1' },
          students: { first_name: 'Ada', last_name: 'Lovelace' },
        },
      ]);

      await service.markBulkAttendance(
        authorization(),
        'class-1',
        new Date('2026-04-01'),
        ['s1'],
        'absent',
      );
      await new Promise((r) => setImmediate(r));

      expect(prisma.student_guardians.findMany).not.toHaveBeenCalled();
      expect(notify.notifyAbsence).not.toHaveBeenCalled();
    });

    it('triggers notifyAbsence addressed to each GUARDIAN user_id (not the student)', async () => {
      approveGuardianNotice();
      // The "your child was marked absent" alert is PARENT-addressed: resolve
      // recipients via student_guardians → guardians.user_id, never the student
      // (who would also be wrongly SMS-billed for a parent-worded message).
      setupHappyPath();
      prisma.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's1',
          guardians: { user_id: 'guardian-user-1' },
          students: { first_name: 'Ada', last_name: 'Lovelace' },
        },
        {
          student_id: 's2',
          guardians: { user_id: 'guardian-user-2' },
          students: { first_name: 'Grace', last_name: 'Hopper' },
        },
      ]);

      await service.markBulkAttendance(
        authorization(),
        'class-1',
        new Date('2026-04-01'),
        ['s1', 's2'],
        'absent',
      );
      // The notify is fire-and-forget; allow the microtask queue to drain.
      await new Promise((r) => setImmediate(r));

      // Query is tenant-scoped and bounded to the absent studentIds.
      expect(prisma.student_guardians.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            student_id: { in: ['s1', 's2'] },
          }),
        }),
      );
      expect(notify.notifyAbsence).toHaveBeenCalledTimes(2);
      expect(notify.notifyAbsence).toHaveBeenCalledWith(
        'guardian-user-1',
        'tenant-1',
        expect.objectContaining({ studentName: 'Ada Lovelace' }),
      );
      expect(notify.notifyAbsence).toHaveBeenCalledWith(
        'guardian-user-2',
        'tenant-1',
        expect.objectContaining({ studentName: 'Grace Hopper' }),
      );
      // The student's own id/profile must never receive the parent-worded message.
      expect(notify.notifyAbsence).not.toHaveBeenCalledWith(
        's1',
        expect.anything(),
        expect.anything(),
      );
    });

    it('skips a guardian link whose account link is missing (user_id null) without coercing an empty recipient', async () => {
      approveGuardianNotice();
      // INV-TENANCY-012: a student_guardians link whose guardian has no linked
      // account (user_id null) cannot be delivered; it is dropped before the
      // recipient set is built, never coerced to ''.
      setupHappyPath();
      prisma.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's1',
          guardians: { user_id: null },
          students: { first_name: 'Ada', last_name: 'Lovelace' },
        },
        {
          student_id: 's2',
          guardians: { user_id: 'guardian-user-2' },
          students: { first_name: 'Grace', last_name: 'Hopper' },
        },
      ]);

      await service.markBulkAttendance(
        authorization(),
        'class-1',
        new Date('2026-04-01'),
        ['s1', 's2'],
        'absent',
      );
      await new Promise((r) => setImmediate(r));

      expect(notify.notifyAbsence).toHaveBeenCalledTimes(1);
      expect(notify.notifyAbsence).toHaveBeenCalledWith(
        'guardian-user-2',
        'tenant-1',
        expect.objectContaining({ studentName: 'Grace Hopper' }),
      );
      // The unlinked guardian receives nothing — no empty-string recipient.
      expect(notify.notifyAbsence).not.toHaveBeenCalledWith(
        '',
        expect.anything(),
        expect.anything(),
      );
      expect(notify.notifyAbsence).not.toHaveBeenCalledWith(
        undefined,
        expect.anything(),
        expect.anything(),
      );
    });

    it('dedupes a guardian linked to several absent children into one notification', async () => {
      approveGuardianNotice();
      // One guardian for both absentees → a single notification listing both
      // children, not one per child.
      setupHappyPath();
      prisma.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's1',
          guardians: { user_id: 'guardian-user-1' },
          students: { first_name: 'Ada', last_name: 'Lovelace' },
        },
        {
          student_id: 's2',
          guardians: { user_id: 'guardian-user-1' },
          students: { first_name: 'Charles', last_name: 'Babbage' },
        },
      ]);

      await service.markBulkAttendance(
        authorization(),
        'class-1',
        new Date('2026-04-01'),
        ['s1', 's2'],
        'absent',
      );
      await new Promise((r) => setImmediate(r));

      expect(notify.notifyAbsence).toHaveBeenCalledTimes(1);
      const [, , info] = notify.notifyAbsence.mock.calls[0];
      expect(info.studentName).toContain('Ada Lovelace');
      expect(info.studentName).toContain('Charles Babbage');
    });

    it('INV-TRUTH-004: notifies a linked guardian beyond the old fan-out cap', async () => {
      approveGuardianNotice();
      setupHappyPath();
      const links = [
        ...Array.from({ length: 1000 }, (_, i) => ({
          student_id: 's1',
          guardians: { user_id: null },
          students: { first_name: `Unlinked-${i}`, last_name: 'Guardian' },
        })),
        {
          student_id: 's1',
          guardians: { user_id: 'guardian-after-old-cap' },
          students: { first_name: 'Late', last_name: 'Guardian' },
        },
      ];
      prisma.student_guardians.findMany.mockImplementationOnce(
        async (args: { take?: number }) =>
          args.take ? links.slice(0, args.take) : links,
      );

      await service.markBulkAttendance(
        authorization(),
        'class-1',
        new Date('2026-04-01'),
        ['s1'],
        'absent',
      );
      await new Promise((resolve) => setImmediate(resolve));

      expect(notify.notifyAbsence).toHaveBeenCalledTimes(1);
      expect(notify.notifyAbsence).toHaveBeenCalledWith(
        'guardian-after-old-cap',
        'tenant-1',
        expect.objectContaining({ studentName: 'Late Guardian' }),
      );
    });

    it('skips guardians with no linked user account (user_id null)', async () => {
      approveGuardianNotice();
      // A guardian whose user_id is null has no public_users row to receive the
      // notification — it must be skipped, mirroring the old profile_id-null skip.
      setupHappyPath();
      prisma.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's1',
          guardians: { user_id: 'guardian-user-1' },
          students: { first_name: 'Ada', last_name: 'Lovelace' },
        },
        {
          student_id: 's2',
          guardians: { user_id: null },
          students: { first_name: 'Grace', last_name: 'Hopper' },
        },
      ]);

      await service.markBulkAttendance(
        authorization(),
        'class-1',
        new Date(),
        ['s1', 's2'],
        'absent',
      );
      await new Promise((r) => setImmediate(r));

      expect(notify.notifyAbsence).toHaveBeenCalledTimes(1);
      expect(notify.notifyAbsence).toHaveBeenCalledWith(
        'guardian-user-1',
        'tenant-1',
        expect.any(Object),
      );
    });

    it('does not re-send absence notifications for an unchanged replay', async () => {
      approveGuardianNotice();
      setupHappyPath();
      let absenceReads = 0;
      prisma.attendance_entries.findMany.mockReset();
      prisma.attendance_entries.findMany.mockImplementation(
        ({ where }: any) => {
          if (where.status === 'absent') {
            absenceReads += 1;
            return Promise.resolve(
              absenceReads === 1 ? [] : [{ student_id: 's1' }],
            );
          }
          return Promise.resolve([]);
        },
      );
      prisma.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's1',
          guardians: { user_id: 'guardian-user-1' },
          students: { first_name: 'Ada', last_name: 'Lovelace' },
        },
      ]);

      await service.markBulkAttendance(
        authorization(),
        'class-1',
        new Date('2026-04-01'),
        ['s1'],
        'absent',
      );
      await new Promise((resolve) => setImmediate(resolve));
      await service.markBulkAttendance(
        authorization(),
        'class-1',
        new Date('2026-04-01'),
        ['s1'],
        'absent',
      );
      await new Promise((resolve) => setImmediate(resolve));

      expect(notify.notifyAbsence).toHaveBeenCalledTimes(1);
      expect(prisma.student_guardians.findMany).toHaveBeenCalledTimes(1);
    });

    it('survives a notifyAbsence rejection without crashing', async () => {
      approveGuardianNotice();
      setupHappyPath();
      prisma.student_guardians.findMany.mockResolvedValue([
        {
          student_id: 's1',
          guardians: { user_id: 'guardian-user-1' },
          students: { first_name: 'Ada', last_name: 'Lovelace' },
        },
      ]);
      notify.notifyAbsence.mockRejectedValueOnce(
        new Error('SMS provider down'),
      );

      // Should not throw — Promise.allSettled handles the rejection.
      await expect(
        service.markBulkAttendance(
          authorization(),
          'class-1',
          new Date(),
          ['s1'],
          'absent',
        ),
      ).resolves.toBeDefined();
      await new Promise((r) => setImmediate(r));
      expect(notify.notifyAbsence).toHaveBeenCalled();
    });

    it('survives a student_guardians.findMany rejection inside the notify path', async () => {
      approveGuardianNotice();
      setupHappyPath();
      prisma.student_guardians.findMany.mockRejectedValueOnce(
        new Error('db hiccup'),
      );

      await expect(
        service.markBulkAttendance(
          authorization(),
          'class-1',
          new Date(),
          ['s1'],
          'absent',
        ),
      ).resolves.toBeDefined();
      await new Promise((r) => setImmediate(r));
      // notifyAbsence never called because the guardian fetch rejected.
      expect(notify.notifyAbsence).not.toHaveBeenCalled();
    });

    it('upserts each new entry on the unique (record, student) key (R9-11)', async () => {
      setupHappyPath();

      await service.markBulkAttendance(
        authorization(),
        'class-1',
        new Date('2026-04-01'),
        ['s1', 's2'],
        'present',
      );

      // R9-11: createMany was not idempotent under concurrent offline replays —
      // the losing create threw P2002 and aborted the whole $transaction.
      // Each new entry is now upserted on the @@unique key instead.
      expect(prisma.attendance_entries.upsert).toHaveBeenCalledTimes(2);
      expect(prisma.attendance_entries.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            attendance_record_id_student_id: {
              attendance_record_id: 'rec-1',
              student_id: 's1',
            },
            tenant_id: 'tenant-1',
            organization_id: 'organization-1',
          },
          create: expect.objectContaining({
            tenant_id: 'tenant-1',
            organization_id: 'organization-1',
            attendance_record_id: 'rec-1',
            student_id: 's1',
            status: 'present',
          }),
          update: expect.objectContaining({ status: 'present' }),
        }),
      );
      // The non-idempotent createMany path is gone.
      expect(prisma.attendance_entries.update).not.toHaveBeenCalled();
    });

    it('refuses to overwrite an entry already marked in the register (BP-ATTENDANCE-BULK-001)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
      ]);
      prisma.attendance_records.upsert.mockResolvedValue({
        id: 'rec-1',
        organization_id: 'organization-1',
      });
      // s1 already has a mark on this register: the bulk call must not
      // update it in place, and must not write any other learner either.
      prisma.attendance_entries.findMany.mockResolvedValueOnce([
        { student_id: 's1', status: 'present' },
      ]);

      await expect(
        service.markBulkAttendance(
          authorization(),
          'class-1',
          new Date('2026-04-01'),
          ['s1'],
          'late',
        ),
      ).rejects.toMatchObject({ code: 'ATTENDANCE.BULK.ALREADY_MARKED' });
      expect(prisma.attendance_entries.update).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.upsert).not.toHaveBeenCalled();
      expect(audit.log).not.toHaveBeenCalled();
    });
  });

  describe('markBulkAttendance when the school has not approved bulk marking', () => {
    it('refuses with 403 before any database read or write (BP-ATTENDANCE-BULK-001)', async () => {
      bulkPolicySpy.mockReturnValue(false);
      await expect(
        service.markBulkAttendance(
          createAttendanceMarkAuthorization({
            userId: 'user-1',
            tenantId: 'tenant-1',
            authorizedRoleRows: [{ role: 'teacher', organization_id: null }],
            organizationScope: { tenantWide: true, organizationIds: [] },
          }),
          'class-1',
          new Date('2026-04-01'),
          ['s1'],
          'present',
        ),
      ).rejects.toMatchObject({ code: 'ATTENDANCE.BULK.NOT_APPROVED' });
      expect(prisma.classes.findFirst).not.toHaveBeenCalled();
      expect(prisma.attendance_records.upsert).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.upsert).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.update).not.toHaveBeenCalled();
      expect(audit.log).not.toHaveBeenCalled();
    });
  });
});
