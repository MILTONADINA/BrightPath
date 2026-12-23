import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { AttendanceBulkService } from './attendance-bulk.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { atTimestampVersion } from '../common/timestamp-version';
import { captureGrantStore } from './attendance-capture-grant.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

describe('AttendanceBulkService', () => {
  const ATTENDANCE_DATE = new Date('2026-02-10T00:00:00.000Z');
  let service: AttendanceBulkService;
  let prisma: any;

  beforeEach(async () => {
    prisma = staffedAt(
      {
        // FR-002: the caller holds the capture grant in organization-1.
        ...captureGrantStore([{ organizationId: 'organization-1' }]),
        student_enrollments: { findMany: jest.fn() },
        // Legacy section-homeroom ownership lookup. Enrollment validation now
        // traverses this relation in the student_enrollments query itself.
        class_sections: {
          findMany: jest.fn().mockResolvedValue([{ id: 'sec-1' }]),
        },
        // Object-level authz (assertCanMarkClass, via assertCanMarkEntries):
        // resolves whether the caller is an assigned subject teacher.
        class_subjects: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
        user_roles: {
          findMany: jest.fn().mockResolvedValue([
            { role: 'teacher', organization_id: null },
            { role: 'admin', organization_id: null },
          ]),
        },
        classes: {
          findFirst: jest.fn().mockResolvedValue({
            class_teacher_id: null,
            organization_id: 'organization-1',
          }),
        },
        // R16-01 FK guard: bulkUpsertEntries now asserts every referenced record
        // and student is in-tenant first. Default: all owned (echo back the ids).
        attendance_records: {
          findMany: jest.fn().mockImplementation(({ where }: any) => {
            const ids = where.id?.in ?? [];
            return Promise.resolve(
              ids.map((id: string) => ({
                id,
                updated_at: new Date('2026-08-24T07:00:00.000Z'),
              })),
            );
          }),
          updateMany: jest.fn().mockImplementation(({ where }: any) => ({
            count: (where.id?.in ?? [where.id]).filter(Boolean).length,
          })),
        },
        students: {
          findMany: jest.fn().mockImplementation(({ where }: any) => {
            const ids = where.id?.in ?? [];
            return Promise.resolve(ids.map((id: string) => ({ id })));
          }),
        },
        attendance_entries: {
          findMany: jest.fn(),
          update: jest.fn(),
          createMany: jest.fn(),
          upsert: jest.fn(),
        },
        $transaction: jest.fn().mockImplementation(async (cb: any) =>
          cb(
            staffedAt(
              {
                // Same simulated database as the root client: the enrolment gate and
                // the assignment gate now run inside the transaction, so tx reads must
                // see the same fakes.
                classes: prisma.classes,
                access_grants: prisma.access_grants,
                access_grant_revocations: prisma.access_grant_revocations,
                organizations: prisma.organizations,
                staff: prisma.staff,
                class_subjects: prisma.class_subjects,
                tenants: prisma.tenants,
                user_roles: prisma.user_roles,
                student_enrollments: prisma.student_enrollments,
                attendance_records: {
                  // Shared rows, with the version column defaulted: per-test overrides
                  // supply class_id/date for the enrolment gate, and the version
                  // advance in the same transaction still needs updated_at.
                  findMany: jest.fn(async (args: any) =>
                    (await prisma.attendance_records.findMany(args)).map(
                      (row: any) => ({
                        updated_at: new Date('2026-08-24T07:00:00.000Z'),
                        // FR-016: every register carries its class's school leaf.
                        organization_id: 'organization-1',
                        status: 'draft',
                        ...row,
                      }),
                    ),
                  ),
                  updateMany: prisma.attendance_records.updateMany,
                },
                attendance_entries: {
                  findMany: prisma.attendance_entries.findMany,
                  update: prisma.attendance_entries.update,
                  createMany: prisma.attendance_entries.createMany,
                  upsert: prisma.attendance_entries.upsert,
                },
              },
              'organization-1',
            ),
          ),
        ),
      },
      'organization-1',
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceBulkService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(AttendanceBulkService);
  });

  describe('validateStudentEnrollments', () => {
    it('returns immediately for empty input', async () => {
      await expect(
        service.validateStudentEnrollments(
          [],
          'class-1',
          'tenant-1',
          ATTENDANCE_DATE,
        ),
      ).resolves.toBeUndefined();
      expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    });

    it('passes when all students are enrolled', async () => {
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
        { student_id: 's2' },
      ]);
      await expect(
        service.validateStudentEnrollments(
          ['s1', 's2'],
          'class-1',
          'tenant-1',
          ATTENDANCE_DATE,
        ),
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
          ATTENDANCE_DATE,
        ),
      ).rejects.toThrow(DomainException);
    });

    it('pushes the parent-class filter into the enrollment query', async () => {
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
      ]);
      await service.validateStudentEnrollments(
        ['s1'],
        'class-1',
        'tenant-1',
        ATTENDANCE_DATE,
      );
      expect(prisma.class_sections.findMany).not.toHaveBeenCalled();
      expect(prisma.student_enrollments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            student_id: { in: ['s1'] },
            class_sections: {
              class_id: 'class-1',
              tenant_id: 'tenant-1',
            },
            tenant_id: 'tenant-1',
            enrollment_date: { lte: ATTENDANCE_DATE },
            OR: [
              { completion_date: null },
              { completion_date: { gte: ATTENDANCE_DATE } },
            ],
            AND: [
              {
                OR: [
                  { deleted_at: null },
                  { deleted_at: { gte: ATTENDANCE_DATE } },
                ],
              },
            ],
          }),
        }),
      );
      expect(
        prisma.student_enrollments.findMany.mock.calls[0][0],
      ).not.toHaveProperty('take');
      expect(
        prisma.student_enrollments.findMany.mock.calls[0][0].where,
      ).not.toHaveProperty('status');
    });

    it('flags all students as unenrolled when no matching enrollment exists', async () => {
      prisma.student_enrollments.findMany.mockResolvedValue([]);
      await expect(
        service.validateStudentEnrollments(
          ['s1'],
          'class-1',
          'tenant-1',
          ATTENDANCE_DATE,
        ),
      ).rejects.toThrow();
    });

    it('INV-TRUTH-004 keeps an enrollment beyond the old section cap visible', async () => {
      prisma.class_sections.findMany.mockResolvedValue(
        Array.from({ length: 200 }, (_, index) => ({ id: `sec-${index}` })),
      );
      prisma.student_enrollments.findMany.mockImplementation(({ where }: any) =>
        Promise.resolve(
          where.class_sections ? [{ student_id: 'student-late' }] : [],
        ),
      );

      await expect(
        service.validateStudentEnrollments(
          ['student-late'],
          'class-1',
          'tenant-1',
          ATTENDANCE_DATE,
        ),
      ).resolves.toBeUndefined();
      expect(prisma.class_sections.findMany).not.toHaveBeenCalled();
    });

    it('does not silently drop students in cohorts larger than 500', async () => {
      // A large lecture cohort: any cap would truncate the enrolment lookup and
      // falsely flag the overflow as not enrolled.
      const studentIds = Array.from({ length: 600 }, (_, i) => `s${i}`);
      prisma.student_enrollments.findMany.mockResolvedValue(
        studentIds.map((student_id) => ({ student_id })),
      );

      await expect(
        service.validateStudentEnrollments(
          studentIds,
          'class-1',
          'tenant-1',
          ATTENDANCE_DATE,
        ),
      ).resolves.toBeUndefined();
      expect(
        prisma.student_enrollments.findMany.mock.calls[0][0],
      ).not.toHaveProperty('take');
    });

    it('INV-TRUTH-004 reads past duplicate enrollment candidates', async () => {
      const candidates = [
        { student_id: 's1' },
        { student_id: 's1' },
        { student_id: 's2' },
      ];
      prisma.student_enrollments.findMany.mockImplementation(
        ({ take }: { take?: number }) => {
          // Model Prisma's non-native DISTINCT: SQL limiting happens before
          // the client removes duplicate projections.
          const limited = take ? candidates.slice(0, take) : candidates;
          return Promise.resolve(
            limited.filter(
              (row, index) =>
                limited.findIndex(
                  (candidate) => candidate.student_id === row.student_id,
                ) === index,
            ),
          );
        },
      );

      await expect(
        service.validateStudentEnrollments(
          ['s1', 's2'],
          'class-1',
          'tenant-1',
          ATTENDANCE_DATE,
        ),
      ).resolves.toBeUndefined();
      expect(
        prisma.student_enrollments.findMany.mock.calls[0][0],
      ).not.toHaveProperty('take');
    });
  });

  describe('bulkUpsertEntries', () => {
    it('returns [] when given empty data', async () => {
      const result = await service.bulkUpsertEntries([], 'tenant-1');
      expect(result).toEqual([]);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('creates new entries via race-safe upsert when none exist for the keys', async () => {
      prisma.attendance_entries.findMany
        .mockResolvedValueOnce([]) // first call inside tx — existing
        .mockResolvedValueOnce([{ id: 'e1' }, { id: 'e2' }]); // second — return
      prisma.attendance_entries.upsert.mockResolvedValue({ id: 'e1' });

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

      // R9-11: createMany is not idempotent against @@unique(record,student);
      // a concurrent replay would throw P2002. We upsert on the composite key.
      expect(prisma.attendance_entries.createMany).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.upsert).toHaveBeenCalledTimes(2);
      expect(prisma.attendance_entries.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            attendance_record_id_student_id: {
              attendance_record_id: 'r1',
              student_id: 's1',
            },
            tenant_id: 'tenant-1',
            organization_id: 'organization-1',
          },
        }),
      );
      expect(prisma.attendance_entries.update).not.toHaveBeenCalled();
      expect(prisma.attendance_records.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'r1',
            tenant_id: 'tenant-1',
            updated_at: atTimestampVersion(
              new Date('2026-08-24T07:00:00.000Z'),
            ),
          }),
          data: { updated_at: expect.any(Date) },
        }),
      );
      expect(result).toHaveLength(2);
    });

    it('R9-11: a concurrent/offline replay of the same key upserts (no P2002 500)', async () => {
      // Both the original and the replay read 'no existing entry' (the loser of
      // the race). With createMany this throws P2002 and aborts the whole batch;
      // upsert turns the duplicate into an idempotent no-op update instead.
      prisma.attendance_entries.findMany
        .mockResolvedValueOnce([]) // existing lookup sees nothing
        .mockResolvedValueOnce([{ id: 'e1' }]); // return after upsert
      prisma.attendance_entries.upsert.mockResolvedValue({ id: 'e1' });

      const data = [
        {
          attendance_record_id: 'r1',
          student_id: 's1',
          status: 'present',
          tenant_id: 'tenant-1',
        },
      ] as any;

      await expect(
        service.bulkUpsertEntries(data, 'tenant-1'),
      ).resolves.toHaveLength(1);
      expect(prisma.attendance_entries.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ student_id: 's1' }),
          update: expect.objectContaining({ status: 'present' }),
        }),
      );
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
        expect.objectContaining({
          where: {
            id: 'e1',
            tenant_id: 'tenant-1',
            organization_id: 'organization-1',
          },
        }),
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
      prisma.attendance_entries.upsert.mockResolvedValue({ id: 'e2' });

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

      // s1 already exists -> direct update by id; s2 is new -> race-safe upsert.
      expect(prisma.attendance_entries.update).toHaveBeenCalledTimes(1);
      expect(prisma.attendance_entries.upsert).toHaveBeenCalledTimes(1);
      expect(prisma.attendance_entries.createMany).not.toHaveBeenCalled();
    });
  });

  // R16-01: the direct attendance-entry write endpoints carry a client-supplied
  // attendance_record_id + student_id; foreign refs must be rejected before any
  // write, otherwise the entry attaches to/leaks another tenant's record/student.
  describe('assertEntryRefsInTenant (R16-01)', () => {
    const entry = {
      attendance_record_id: 'rec-1',
      student_id: 's1',
      status: 'present',
    } as any;

    it('no-ops for empty input', async () => {
      await expect(
        service.assertEntryRefsInTenant([], 'tenant-1'),
      ).resolves.toBeUndefined();
    });

    it('throws AUTH_TENANT_MISMATCH for a foreign attendance_record_id', async () => {
      prisma.attendance_records.findMany.mockResolvedValue([]); // not owned
      await expect(
        service.assertEntryRefsInTenant([entry], 'tenant-1'),
      ).rejects.toThrow(DomainException);
      expect(prisma.students.findMany).not.toHaveBeenCalled();
    });

    it('throws AUTH_TENANT_MISMATCH for a foreign student_id', async () => {
      prisma.attendance_records.findMany.mockResolvedValue([{ id: 'rec-1' }]);
      prisma.students.findMany.mockResolvedValue([]); // not owned
      await expect(
        service.assertEntryRefsInTenant([entry], 'tenant-1'),
      ).rejects.toThrow(DomainException);
    });

    it('passes when record and student are both in-tenant', async () => {
      prisma.attendance_records.findMany.mockResolvedValue([{ id: 'rec-1' }]);
      prisma.students.findMany.mockResolvedValue([{ id: 's1' }]);
      await expect(
        service.assertEntryRefsInTenant([entry], 'tenant-1'),
      ).resolves.toBeUndefined();
    });

    it('bulkUpsertEntries rejects a foreign student before any write', async () => {
      prisma.students.findMany.mockResolvedValueOnce([]); // foreign student
      await expect(
        service.bulkUpsertEntries([entry], 'tenant-1'),
      ).rejects.toThrow(DomainException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  // Object-level authz (HIGH): the direct bulk-entry write path must enforce the
  // SAME assertCanMarkClass ownership gate the online mark path does. A plain
  // teacher may only upsert entries into a class they are ASSIGNED to; otherwise
  // they could overwrite another teacher's official attendance under tenant-scope
  // alone. Privileged roles bypass; the internal mark path passes no userId.
  describe('bulkUpsertEntries — object-level ownership authz', () => {
    const entry = {
      attendance_record_id: 'rec-1',
      student_id: 's1',
      status: 'present',
    } as any;

    // The referenced record resolves to class-1 (checkEntryRefsInTenant needs
    // id; assertCanMarkEntries needs class_id — supply both).
    const recordInClass1 = () =>
      prisma.attendance_records.findMany.mockResolvedValue([
        { id: 'rec-1', class_id: 'class-1', date: ATTENDANCE_DATE },
      ]);

    const allowWrite = () => {
      prisma.attendance_entries.findMany
        .mockResolvedValueOnce([]) // existing lookup
        .mockResolvedValueOnce([{ id: 'e1' }]); // returned rows
      prisma.attendance_entries.upsert.mockResolvedValue({ id: 'e1' });
    };

    it('REJECTS a plain teacher not assigned to the class (ForbiddenException)', async () => {
      recordInClass1();
      prisma.class_sections.findMany.mockResolvedValue([
        { id: 'sec-1', class_teacher_id: 'other-teacher' },
      ]);
      prisma.class_subjects.findFirst.mockResolvedValue(null); // teaches nothing

      await expect(
        service.bulkUpsertEntries([entry], 'tenant-1', 'teacher-1', [
          'teacher',
        ]),
      ).rejects.toThrow(ForbiddenException);
      // The assignment gate runs inside the Serializable unit; it must refuse
      // before any entry is read or written.
      expect(prisma.attendance_entries.findMany).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.upsert).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.createMany).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.update).not.toHaveBeenCalled();
    });

    it('ALLOWS a plain teacher who is the class_teacher of the section', async () => {
      recordInClass1();
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-teacher-tag' });
      prisma.classes.findFirst.mockResolvedValue({
        class_teacher_id: 'staff-teacher-tag',
        organization_id: 'organization-1',
      });
      prisma.class_sections.findMany.mockResolvedValue([
        { id: 'sec-1', class_teacher_id: 'staff-teacher-tag' },
      ]);
      // s1 is enrolled — the direct path now also runs the enrolment gate.
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
      ]);
      allowWrite();

      await expect(
        service.bulkUpsertEntries([entry], 'tenant-1', 'teacher-1', [
          'teacher',
        ]),
      ).resolves.toHaveLength(1);
    });

    it('FR-002: a privileged admin is narrowed to an assigned class like any capture', async () => {
      recordInClass1();
      prisma.class_sections.findMany.mockResolvedValue([
        { id: 'sec-1', class_teacher_id: 'other-teacher' },
      ]);
      // s1 is enrolled — the enrolment gate applies to admins too.
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
      ]);
      allowWrite();

      // FR-002: the admin row no longer bypasses the assignment...
      await expect(
        service.bulkUpsertEntries([entry], 'tenant-1', 'admin-1', ['admin']),
      ).rejects.toThrow(
        'You can only mark attendance for a class you are assigned to',
      );
      expect(prisma.class_subjects.findFirst).toHaveBeenCalled();
      // ...an admin who teaches the class (and holds the grant) may.
      prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs-admin' });
      await expect(
        service.bulkUpsertEntries([entry], 'tenant-1', 'admin-1', ['admin']),
      ).resolves.toHaveLength(1);
    });

    it('SKIPS the ownership check when no userId is passed (internal mark path)', async () => {
      recordInClass1();
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      allowWrite();

      // The mark path pre-asserts and calls with only (data, tenantId) — the
      // ownership guard must be a no-op so it does not double-reject.
      await expect(
        service.bulkUpsertEntries([entry], 'tenant-1'),
      ).resolves.toHaveLength(1);
      expect(prisma.class_subjects.findFirst).not.toHaveBeenCalled();
    });
  });

  // Enrolment parity (HIGH): POST /attendance/entries[/bulk] previously skipped
  // the ENROLMENT check that POST /attendance/records/bulk (mark path) and the
  // offline sync path both enforce — attendance could be recorded for an
  // in-tenant student NOT enrolled in the record's class. The direct path must
  // resolve each record's class and run the SAME validateStudentEnrollments
  // guard.
  describe('bulkUpsertEntries — enrolment gate (direct-entry path)', () => {
    // FR-002: the admin of these cases also teaches the class (a privileged
    // row no longer bypasses the assignment).
    beforeEach(() => {
      prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs-admin' });
    });
    const entry = {
      attendance_record_id: 'rec-1',
      student_id: 's1',
      status: 'present',
    } as any;

    // Record resolves to class-1 with a real class_id (all three record
    // lookups — FK guard, ownership, enrolment — share this mock). Explicit
    // class_id prevents a silent skip inside the enrolment guard.
    const recordInClass1 = () =>
      prisma.attendance_records.findMany.mockResolvedValue([
        { id: 'rec-1', class_id: 'class-1', date: ATTENDANCE_DATE },
      ]);

    it('REJECTS a student not enrolled in the record class (before any write)', async () => {
      recordInClass1();
      prisma.student_enrollments.findMany.mockResolvedValue([]); // not enrolled

      await expect(
        service.bulkUpsertEntries([entry], 'tenant-1', 'admin-1', ['admin']),
      ).rejects.toThrow(DomainException);
      // Rolled back before any entry write (the check now runs in the tx).
      expect(prisma.attendance_entries.upsert).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.createMany).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.update).not.toHaveBeenCalled();
    });

    it('resolves the record class and scopes the enrolment lookup to it', async () => {
      recordInClass1();
      prisma.student_enrollments.findMany.mockResolvedValue([]);

      await expect(
        service.bulkUpsertEntries([entry], 'tenant-1', 'admin-1', ['admin']),
      ).rejects.toThrow(DomainException);
      // The enrolment guard resolves rec-1 → class-1 inside the final query.
      expect(prisma.student_enrollments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            student_id: { in: ['s1'] },
            class_sections: {
              class_id: 'class-1',
              tenant_id: 'tenant-1',
            },
            tenant_id: 'tenant-1',
            enrollment_date: { lte: ATTENDANCE_DATE },
            OR: [
              { completion_date: null },
              { completion_date: { gte: ATTENDANCE_DATE } },
            ],
            AND: [
              {
                OR: [
                  { deleted_at: null },
                  { deleted_at: { gte: ATTENDANCE_DATE } },
                ],
              },
            ],
          }),
        }),
      );
    });

    it('ALLOWS an enrolled student through (write proceeds)', async () => {
      recordInClass1();
      prisma.student_enrollments.findMany.mockResolvedValue([
        { student_id: 's1' },
      ]);
      prisma.attendance_entries.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: 'e1' }]);
      prisma.attendance_entries.upsert.mockResolvedValue({ id: 'e1' });

      await expect(
        service.bulkUpsertEntries([entry], 'tenant-1', 'admin-1', ['admin']),
      ).resolves.toHaveLength(1);
    });

    it('SKIPS the gate on the internal mark path (no userId — pre-validated)', async () => {
      recordInClass1();
      prisma.attendance_entries.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: 'e1' }]);
      prisma.attendance_entries.upsert.mockResolvedValue({ id: 'e1' });

      await expect(
        service.bulkUpsertEntries([entry], 'tenant-1'),
      ).resolves.toHaveLength(1);
      // markBulkAttendance already ran validateStudentEnrollments — no
      // duplicate enrolment lookup on the internal path.
      expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    });
  });
});
