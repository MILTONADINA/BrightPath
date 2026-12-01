import { PrismaService } from '../prisma/prisma.service';
import { listAttendanceSessions } from './attendance-session-read.helper';
import { upsertAttendanceEntriesInTransaction } from './attendance-entry-transaction.helper';
import { LIST_CURSOR_PATTERN } from '../common/bound-list-cursor.helper';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';

/**
 * Regression specs for the attendance read contract (INV-TRUTH-004 /
 * INV-TRUTH-022). Fixtures apply the real `where`, `take` and `cursor` of each
 * query so the outcome depends on which rows the database would return.
 */

describe('listAttendanceSessions — bounded page with explicit continuation (INV-TRUTH-004 / INV-TRUTH-022)', () => {
  // Cursors are MAC-protected under the LIST_CURSOR purpose key (test-only root).
  const saved = process.env.ENCRYPTION_KEY;
  beforeEach(() => {
    process.env.ENCRYPTION_KEY =
      'attendance-read-contract-test-root-0123456789';
    resetPurposeKeysForTest();
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = saved;
    resetPurposeKeysForTest();
  });

  const uuid = (i: number) =>
    `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
  const rows = Array.from({ length: 150 }, (_, i) => ({
    id: uuid(i),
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
    return {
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
    // G4.2: the cursor is integrity-bound, never a raw record id.
    expect(result.meta.nextCursor).toMatch(LIST_CURSOR_PATTERN);
    // Newest business date first; the unique id breaks ties (API_DESIGN_SPEC §1).
    expect(prisma.attendance_records.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 101,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  // One call site for every page of this fixture (first page, then continuation).
  const listPage = (prisma: ReturnType<typeof buildPrisma>, after?: string) =>
    listAttendanceSessions(
      prisma as unknown as PrismaService,
      'tenant-1',
      'admin-1',
      100,
      ['admin'],
      after,
    );

  it('a continuation cursor reads the page after that session', async () => {
    const prisma = buildPrisma();
    const first = await listPage(prisma);
    await listPage(prisma, first.meta.nextCursor ?? undefined);

    // The 100th row of the first page is index 99 (date 2026-04-20, uuid(50)).
    const lastDate = new Date('2026-04-20T00:00:00.000Z');
    expect(prisma.attendance_records.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            expect.objectContaining({ tenant_id: 'tenant-1' }),
            {
              OR: [
                { date: { lt: lastDate } },
                { date: lastDate, id: { lt: uuid(50) } },
              ],
            },
          ],
        },
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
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
              // FR-016: each register carries its school leaf.
              organization_id: 'org-1',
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
