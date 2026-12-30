import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AttendanceRecordsService } from './attendance-records.service';
import { capturingTeacher } from './attendance-capture-grant.spec-helper';

/**
 * Convergence repro (module attendance, cycles 1-2). These specs are expected
 * to FAIL on the current code; each failure is a finding.
 *
 * Fixtures filter by the real `where` predicates they are handed, so the
 * assertions depend on what the database would select, not on call shapes.
 */

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

interface EnrollmentRow {
  student_id: string;
  enrollment_date: Date;
}

function registerUpdatePrisma(opts: {
  record: { id: string; class_id: string; date: Date; status: string };
  entries: Array<{ student_id: string; attendance_record_id: string }>;
  enrollments: EnrollmentRow[];
}) {
  const prisma = {
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
    // FR-002: an assigned teacher holding the capture grant in org-1.
    ...capturingTeacher([{ organizationId: 'org-1' }]),
    attendance_records: {
      // FR-016: the register is stamped with its class's school (org-1).
      findFirst: jest
        .fn()
        .mockResolvedValue({ ...opts.record, organization_id: 'org-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    attendance_entries: {
      findMany: jest.fn(
        async (args: { where: { attendance_record_id: string } }) =>
          opts.entries.filter(
            (e) => e.attendance_record_id === args.where.attendance_record_id,
          ),
      ),
    },
    student_enrollments: {
      // Real predicate: enrollment_date <= the day being validated.
      findMany: jest.fn(
        async (args: {
          where: {
            student_id: { in: string[] };
            enrollment_date: { lte: Date };
          };
        }) =>
          opts.enrollments.filter(
            (row) =>
              args.where.student_id.in.includes(row.student_id) &&
              row.enrollment_date.getTime() <=
                args.where.enrollment_date.lte.getTime(),
          ),
      ),
    },
    classes: {
      findFirst: jest.fn().mockResolvedValue({
        class_teacher_id: null,
        organization_id: 'org-1',
      }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  return prisma;
}

describe('AttendanceRecordsService.updateRecord — repro (convergence attendance)', () => {
  it('approving a register writes an audit row for the official record (INV-VERIFY-068 official-record)', async () => {
    const prisma = registerUpdatePrisma({
      record: {
        id: 'rec-1',
        class_id: 'class-1',
        date: new Date('2026-03-10T00:00:00Z'),
        status: 'submitted',
      },
      entries: [],
      enrollments: [],
    });
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );

    await svc.updateRecord(
      'rec-1',
      { status: 'approved' },
      'tenant-1',
      'admin-1',
      ['admin'],
    );
    await flush();

    // Current code: updateRecord writes status 'approved' with no audit
    // producer in the service (constructor injects only PrismaService).
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          user_id: 'admin-1',
          resource_id: 'rec-1',
        }),
      }),
    );
  });

  it('a failed approval audit insert fails the approval (INV-SEC-010 fail closed)', async () => {
    const prisma = registerUpdatePrisma({
      record: {
        id: 'rec-1',
        class_id: 'class-1',
        date: new Date('2026-03-10T00:00:00Z'),
        status: 'submitted',
      },
      entries: [],
      enrollments: [],
    });
    prisma.audit_logs.create.mockRejectedValueOnce(new Error('audit down'));
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );
    await expect(
      svc.updateRecord('rec-1', { status: 'approved' }, 'tenant-1', 'admin-1', [
        'admin',
      ]),
    ).rejects.toThrow('audit down');
  });

  it('moving a register date earlier than an entry student enrolment is rejected (INV-TIME-004)', async () => {
    const prisma = registerUpdatePrisma({
      record: {
        id: 'rec-1',
        class_id: 'class-1',
        date: new Date('2026-03-10T00:00:00Z'),
        status: 'draft',
      },
      entries: [{ student_id: 'stu-1', attendance_record_id: 'rec-1' }],
      // stu-1 was enrolled on 2026-03-10; the PATCH moves the day to 2026-03-01.
      enrollments: [
        {
          student_id: 'stu-1',
          enrollment_date: new Date('2026-03-10T00:00:00Z'),
        },
      ],
    });
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );

    const error = await svc
      .updateRecord('rec-1', { date: '2026-03-01' }, 'tenant-1', 'admin-1', [
        'admin',
      ])
      .then(
        () => null,
        (e: unknown) => e,
      );

    // Current code: updateRecord resolves; only the future-day bound runs.
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.STUDENT_NOT_ENROLLED,
    );
  });
});
