import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceRecordsService } from './attendance-records.service';
import { AttendanceBulkService } from './attendance-bulk.service';
import { captureGrantStore } from './attendance-capture-grant.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * Convergence repro (module attendance, cycles 1-2) for the direct-entry
 * authorization race (INV-CONC-001). Expected to FAIL on the current code.
 *
 * The class-assignment predicate (class_subjects.findFirst on teacher_id and
 * the class's sections) is evaluated against a mutable assignment store. The
 * assignment is revoked by a concurrent transaction AFTER the assignment check
 * and BEFORE the write transaction begins, which is the window the candidate
 * describes.
 */

interface Store {
  assigned: boolean;
}

function directEntryPrisma(store: Store, revokeBeforeTx: boolean) {
  const entries: Array<Record<string, unknown>> = [];
  const enrolled = new Set(['stu-1']);
  const prisma: Record<string, unknown> = staffedAt(
    {
      // FR-002: the teacher holds the capture grant in the class's school.
      ...captureGrantStore([{ organizationId: 'org-1' }]),
      attendance_records: {
        findMany: jest.fn(
          async (args: { where: { id?: { in: string[] } } }) => {
            const all = [
              {
                id: 'rec-1',
                class_id: 'class-1',
                organization_id: 'org-1',
                date: new Date('2026-03-10T00:00:00Z'),
                status: 'draft',
                updated_at: new Date('2026-03-10T00:00:00Z'),
              },
            ];
            return args.where.id
              ? all.filter((r) => args.where.id?.in.includes(r.id))
              : all;
          },
        ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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
          .mockResolvedValue([{ role: 'teacher', organization_id: 'org-1' }]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      students: {
        findMany: jest.fn(async (args: { where: { id: { in: string[] } } }) =>
          args.where.id.in.map((id) => ({ id })),
        ),
      },
      class_sections: { findMany: jest.fn().mockResolvedValue([]) },
      // Real predicate: a teacher's subject assignment in this class.
      class_subjects: {
        findFirst: jest.fn(async () =>
          store.assigned ? { id: 'cs-1' } : null,
        ),
      },
      student_enrollments: {
        findMany: jest.fn(
          async (args: { where: { student_id: { in: string[] } } }) =>
            args.where.student_id.in
              .filter((id) => enrolled.has(id))
              .map((student_id) => ({ student_id })),
        ),
      },
      attendance_entries: {
        // Existing-row lookup of the bulk write path: no prior entries.
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn(async (args: { create: Record<string, unknown> }) => {
          entries.push(args.create);
          return { id: 'e-1', ...args.create };
        }),
      },
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
        // A concurrent unassignment commits between the check and this write.
        if (revokeBeforeTx) store.assigned = false;
        return fn(prisma);
      }),
    },
    'org-1',
  );
  return { prisma, entries };
}

const entry = {
  attendance_record_id: 'rec-1',
  student_id: 'stu-1',
  status: 'present',
} as unknown as Prisma.attendance_entriesUncheckedCreateInput;

describe('AttendanceRecordsService.upsertEntry — assignment race repro (convergence attendance)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('control: a teacher still assigned to the class can write the entry', async () => {
    const store: Store = { assigned: true };
    const { prisma, entries } = directEntryPrisma(store, false);
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );

    await svc.upsertEntry(entry, 'tenant-1', 'teacher-1', ['teacher']);

    expect(entries).toHaveLength(1);
  });

  it('a teacher unassigned before the write transaction commits must not write (INV-CONC-001)', async () => {
    const store: Store = { assigned: true };
    const { prisma, entries } = directEntryPrisma(store, true);
    const svc = new AttendanceRecordsService(
      prisma as unknown as PrismaService,
    );

    // The check reads the assignment while it still exists; the revocation
    // commits before the transaction runs.
    const outcome = await svc
      .upsertEntry(entry, 'tenant-1', 'teacher-1', ['teacher'])
      .then(
        () => 'committed',
        (e: unknown) => e,
      );

    // Current code: the check runs outside the Serializable transaction, so
    // the write commits to a class the teacher no longer owns.
    expect(outcome).toBeInstanceOf(ForbiddenException);
    expect(entries).toHaveLength(0);
  });
});

describe('AttendanceBulkService.bulkUpsertEntries — assignment race repro (convergence attendance)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('a teacher unassigned before the bulk write transaction commits must not write (INV-CONC-001)', async () => {
    const store: Store = { assigned: true };
    const { prisma, entries } = directEntryPrisma(store, true);
    const svc = new AttendanceBulkService(prisma as unknown as PrismaService);

    const outcome = await svc
      .bulkUpsertEntries([entry], 'tenant-1', 'teacher-1', ['teacher'])
      .then(
        () => 'committed',
        (e: unknown) => e,
      );

    expect(outcome).toBeInstanceOf(ForbiddenException);
    expect(entries).toHaveLength(0);
  });
});
