import { listAttendanceSessions } from './attendance-session-read.helper';

/**
 * US-52.1 / FR-001 / FR-002: the attendance session list counts only sessions
 * inside the caller's read scope (one `where` for the page and the count, one
 * snapshot), and its meta labels page_count separately from cohort_total.
 */
jest.mock('./attendance-read-scope.helper', () => ({
  attendanceRecordReadWhere: jest.fn(async (_p: unknown, tenantId: string) => ({
    tenant_id: tenantId,
    organization_id: { in: ['school-a'] },
  })),
}));

const TENANT = '00000000-0000-4000-8000-000000000001';
const AS_OF = '2026-11-10T12:00:00.000Z';

function session(id: string) {
  return {
    id,
    class_id: 'class-1',
    date: new Date('2026-11-09T00:00:00Z'),
    created_at: new Date('2026-11-09T00:00:00Z'),
    status: 'draft',
    marked_by: 'staff-1',
    notes: null,
    classes: { id: 'class-1', name: 'Grade 1' },
    attendance_entries: [],
  };
}

describe('US-52.1 FR-002 attendance session list totals', () => {
  const prisma: any = {
    attendance_records: { findMany: jest.fn(), count: jest.fn() },
    profiles: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn().mockResolvedValue([{ now: new Date(AS_OF) }]),
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$queryRaw.mockResolvedValue([{ now: new Date(AS_OF) }]);
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
  });

  it('US-52.1 FR-001 rows and the count carry the same scope predicate', async () => {
    prisma.attendance_records.findMany.mockResolvedValueOnce([]);
    prisma.attendance_records.count.mockResolvedValueOnce(0);

    await listAttendanceSessions(prisma, TENANT, 'user-1', 25, ['admin']);

    const rowsWhere = prisma.attendance_records.findMany.mock.calls[0][0].where;
    expect(prisma.attendance_records.count.mock.calls[0][0].where).toEqual(
      rowsWhere,
    );
    expect(rowsWhere).toMatchObject({
      tenant_id: TENANT,
      organization_id: { in: ['school-a'] },
    });
  });

  it('US-52.1 FR-002 page_count is this page and cohort_total is the scoped count', async () => {
    prisma.attendance_records.findMany.mockResolvedValueOnce([
      session('rec-1'),
      session('rec-2'),
    ]);
    prisma.attendance_records.count.mockResolvedValueOnce(5);

    const result = await listAttendanceSessions(prisma, TENANT, 'user-1', 1, [
      'admin',
    ]);

    expect(result.data).toHaveLength(1);
    expect(result.meta).toMatchObject({
      total: 5,
      cohort_total: 5,
      page_count: 1,
      limit: 1,
      hasMore: true,
      completeness: 'SNAPSHOT',
      as_of: AS_OF,
    });
    expect(result.meta).toHaveProperty(
      'scope_digest',
      expect.stringMatching(/^[a-f0-9]{64}$/),
    );
  });
});
