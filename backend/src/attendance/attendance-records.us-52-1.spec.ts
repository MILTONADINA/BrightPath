import {
  findAttendanceRecords,
  findStudentAttendanceRecords,
} from './attendance-record-read.helper';

/**
 * US-52.1 / FR-001 / FR-002: the attendance record list counts inside the
 * caller's read scope (one `where` for rows and count, one snapshot) and
 * labels page_count separately from the cohort_total with as_of and scope.
 */
jest.mock('./attendance-read-scope.helper', () => ({
  attendanceRecordReadWhere: jest.fn(async (_p: unknown, tenantId: string) => ({
    tenant_id: tenantId,
    organization_id: { in: ['school-a'] },
  })),
}));

const TENANT = '00000000-0000-4000-8000-000000000001';
const AS_OF = '2026-11-10T12:00:00.000Z';

describe('US-52.1 FR-002 attendance record list totals', () => {
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    attendance_records: { findMany: jest.fn(), count: jest.fn() },
    attendance_entries: { findMany: jest.fn(), count: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ now: new Date(AS_OF) }]),
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.$queryRaw.mockResolvedValue([{ now: new Date(AS_OF) }]);
    prisma.$transaction.mockImplementation(
      (work: (tx: typeof prisma) => unknown) => work(prisma),
    );
  });

  it('US-52.1 FR-001 applies the scope predicate to the rows and the count alike', async () => {
    prisma.attendance_records.findMany.mockResolvedValueOnce([]);
    prisma.attendance_records.count.mockResolvedValueOnce(0);

    await findAttendanceRecords(prisma as never, 'user-1', {
      page: 1,
      limit: 25,
      roles: ['teacher'],
    });

    const rowsWhere = prisma.attendance_records.findMany.mock.calls[0][0].where;
    expect(prisma.attendance_records.count.mock.calls[0][0].where).toEqual(
      rowsWhere,
    );
    expect(rowsWhere).toMatchObject({
      tenant_id: TENANT,
      organization_id: { in: ['school-a'] },
    });
  });

  it('US-52.1 FR-002 labels page_count and cohort_total separately, with as_of and scope_digest', async () => {
    prisma.attendance_records.findMany.mockResolvedValueOnce([
      { id: 'r-1' },
      { id: 'r-2' },
    ]);
    prisma.attendance_records.count.mockResolvedValueOnce(7);

    const result = await findAttendanceRecords(prisma as never, 'user-1', {
      page: 2,
      limit: 2,
      roles: ['teacher'],
    });

    expect(result.meta).toMatchObject({
      total: 7,
      cohort_total: 7,
      page_count: 2,
      page: 2,
      limit: 2,
      hasMore: true,
      completeness: 'SNAPSHOT',
      as_of: AS_OF,
    });
    expect(result.meta.scope_digest).toMatch(/^[a-f0-9]{64}$/);
  });

  it('US-52.1 FR-002 a student attendance page labels page_count and cohort_total from one snapshot', async () => {
    prisma.attendance_entries.findMany.mockResolvedValueOnce([
      {
        id: 'e-1',
        status: 'present',
        attendance_records: { date: new Date('2026-11-09T00:00:00Z') },
      },
    ]);
    prisma.attendance_entries.count.mockResolvedValueOnce(4);

    const result = await findStudentAttendanceRecords(
      prisma as never,
      'user-1',
      'student-1',
      { page: 1, limit: 1, roles: ['teacher'] },
    );

    expect(prisma.attendance_entries.count.mock.calls[0][0].where).toEqual(
      prisma.attendance_entries.findMany.mock.calls[0][0].where,
    );
    expect(result.data).toEqual([{ status: 'present', date: '2026-11-09' }]);
    expect(result.meta).toMatchObject({
      total: 4,
      cohort_total: 4,
      page_count: 1,
      page: 1,
      limit: 1,
      hasMore: true,
      completeness: 'SNAPSHOT',
      as_of: AS_OF,
    });
  });
});
