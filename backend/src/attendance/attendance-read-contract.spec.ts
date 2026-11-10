import { PrismaService } from '../prisma/prisma.service';
import { listAttendanceSessions } from './attendance-session-read.helper';
import { upsertAttendanceEntriesInTransaction } from './attendance-entry-transaction.helper';

/**
 * Regression specs for the attendance read contract (INV-TRUTH-004 /
 * INV-TRUTH-022). Fixtures apply the real `where`, `take` and `cursor` of each
 * query so the outcome depends on which rows the database would return.
 */

describe('listAttendanceSessions — bounded page with explicit continuation (INV-TRUTH-004 / INV-TRUTH-022)', () => {
  const rows = Array.from({ length: 150 }, (_, i) => ({
    id: `rec-${i}`,
    class_id: 'class-1',
    date: new Date(Date.UTC(2026, 2, 1) + i * 86_400_000),
    created_at: new Date('2026-03-01T00:00:00Z'),
    status: 'draft',
    marked_by: 'admin-1',
    notes: null,
    classes: { id: 'class-1', name: 'Grade 1' },
    attendance_entries: [],
  })).reverse();

  function buildPrisma() {
    // US-52.1 / FR-002: the page and count are read in one snapshot.
    const prisma: any = {
      $queryRaw: jest.fn().mockResolvedValue([{ now: new Date(0) }]),
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
      attendance_records: {
        findMany: jest.fn(async (args: { take?: number; skip?: number }) =>
          rows.slice(0, args.take ?? rows.length),
        ),
        count: jest.fn(async () => rows.length),
      },
      classes: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      profiles: { findMany: jest.fn().mockResolvedValue([]) },
    };
    return prisma;
  }

  it('a register list larger than one page exposes that more rows exist', async () => {
    const prisma = buildPrisma();
    const result = await listAttendanceSessions(
      prisma as unknown as PrismaService,
      'tenant-1',
      'admin-1',
      100,
      ['admin'],
    );

    expect(result).toMatchObject({
      meta: { hasMore: true, total: 150, limit: 100 },
    });
    expect(result.data).toHaveLength(100);
    expect(result.meta.nextCursor).toBe('rec-50');
    // Newest first, with a unique tiebreak so the cursor order is total.
    expect(prisma.attendance_records.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 101,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('a continuation cursor reads the page after that session', async () => {
    const prisma = buildPrisma();
    await listAttendanceSessions(
      prisma as unknown as PrismaService,
      'tenant-1',
      'admin-1',
      100,
      ['admin'],
      'rec-50',
    );

    expect(prisma.attendance_records.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        cursor: { id: 'rec-50' },
        skip: 1,
      }),
    );
  });
});

describe('upsertAttendanceEntriesInTransaction — response completeness (INV-TRUTH-004)', () => {
  it('the bulk response returns every requested (record, student) pair', async () => {
    const recordIds = Array.from({ length: 25 }, (_, r) => `rec-${r}`);
    const studentIds = Array.from({ length: 40 }, (_, s) => `stu-${s}`);
    // The database already holds the full 25 x 40 cross product, in insertion
    // order (record-major). The request writes 500 pairs (the DTO maximum):
    // records 13-24 for every student, and record 0 for students 20-39. Its
    // cross product (13 records x 40 students) is 520 rows, so the response
    // read's take of 500 drops the last 20 rows, and those are requested.
    let nextId = 0;
    const rows = recordIds.flatMap((recordId) =>
      studentIds.map((studentId) => ({
        id: `e-${nextId++}`,
        tenant_id: 'tenant-1',
        attendance_record_id: recordId,
        student_id: studentId,
        status: 'present',
        notes: null,
        arrival_time: null,
      })),
    );
    const requested = rows.filter((row) => {
      const record = Number(row.attendance_record_id.split('-')[1]);
      const student = Number(row.student_id.split('-')[1]);
      return record >= 13 || (record === 0 && student >= 20);
    });
    const requestedKeys = requested.map(
      (r) => `${r.attendance_record_id}|${r.student_id}`,
    );

    const matches = (
      row: (typeof rows)[number],
      where: {
        attendance_record_id?: { in: string[] };
        student_id?: { in: string[] };
        tenant_id?: string;
      },
    ) =>
      (!where.attendance_record_id ||
        where.attendance_record_id.in.includes(row.attendance_record_id)) &&
      (!where.student_id || where.student_id.in.includes(row.student_id)) &&
      (!where.tenant_id || where.tenant_id === row.tenant_id);

    const tx = {
      attendance_records: {
        findMany: jest.fn(async (args: { where: { id?: { in: string[] } } }) =>
          recordIds
            .filter((id) => !args.where.id || args.where.id.in.includes(id))
            .map((id) => ({
              id,
              status: 'draft',
              updated_at: new Date('2026-03-10T00:00:00Z'),
            })),
        ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      attendance_entries: {
        findMany: jest.fn(
          async (args: {
            where: {
              attendance_record_id?: { in: string[] };
              student_id?: { in: string[] };
              tenant_id?: string;
            };
            take?: number;
          }) =>
            rows
              .filter((row) => matches(row, args.where))
              .slice(0, args.take ?? Infinity),
        ),
        update: jest.fn(async (args: { where: { id: string } }) => {
          return rows.find((r) => r.id === args.where.id);
        }),
        upsert: jest.fn(
          async (args: {
            where: {
              attendance_record_id_student_id: {
                attendance_record_id: string;
                student_id: string;
              };
            };
          }) => {
            const key = args.where.attendance_record_id_student_id;
            return rows.find(
              (r) =>
                r.attendance_record_id === key.attendance_record_id &&
                r.student_id === key.student_id,
            );
          },
        ),
      },
    };

    const data = requested.map((r) => ({
      attendance_record_id: r.attendance_record_id,
      student_id: r.student_id,
      status: 'absent',
      notes: null,
      arrival_time: null,
    }));

    const returned = await upsertAttendanceEntriesInTransaction(
      tx as unknown as Parameters<
        typeof upsertAttendanceEntriesInTransaction
      >[0],
      data as unknown as Parameters<
        typeof upsertAttendanceEntriesInTransaction
      >[1],
      'tenant-1',
    );

    const returnedKeys = new Set(
      returned.map((e) => `${e.attendance_record_id}|${e.student_id}`),
    );
    const missing = requestedKeys.filter((k) => !returnedKeys.has(k));
    expect(missing).toEqual([]);
    expect(returned).toHaveLength(requested.length);
  });
});
