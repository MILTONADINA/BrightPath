import {
  assertOperationBaseCurrent,
  readConflictServerRecord,
  readRecordUpdatedAt,
} from './sync-operation-base.helper';

const T = new Date('2026-03-01T10:00:00Z');
const table = (row: unknown) => ({
  findFirst: jest.fn().mockResolvedValue(row),
});
const prisma = (row: unknown = { updated_at: T }) =>
  ({
    attendance_records: table(row),
    grades: table(row),
    security_rounds: table(row),
    students: table(row),
    classes: table(row),
  }) as any;

describe('readRecordUpdatedAt reads the right table under tenant and id', () => {
  it.each([
    'attendance_records',
    'grades',
    'security_rounds',
    'students',
    'classes',
  ] as const)('%s', async (t) => {
    const p = prisma();
    await expect(readRecordUpdatedAt(p, t as any, 'r1', 'tn')).resolves.toEqual(
      T,
    );
    expect(p[t].findFirst).toHaveBeenCalledWith({
      where: { id: 'r1', tenant_id: 'tn' },
      select: { updated_at: true },
    });
  });

  it('returns null when the record does not exist', async () => {
    await expect(
      readRecordUpdatedAt(prisma(null), 'classes' as any, 'r1', 'tn'),
    ).resolves.toBeNull();
  });
});

describe('assertOperationBaseCurrent', () => {
  it('needs no base for a create (no existing record)', async () => {
    await expect(
      assertOperationBaseCurrent(
        prisma(null),
        'classes' as any,
        'r1',
        'tn',
        undefined,
        true,
      ),
    ).resolves.toBeUndefined();
  });

  it('requires a base for an existing record only when asked, and refuses a stale base naming the server version', async () => {
    await expect(
      assertOperationBaseCurrent(
        prisma(),
        'classes' as any,
        'r1',
        'tn',
        undefined,
        false,
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertOperationBaseCurrent(
        prisma(),
        'classes' as any,
        'r1',
        'tn',
        undefined,
        true,
      ),
    ).rejects.toMatchObject({
      response: { code: 'SYNC.BASE_VERSION.REQUIRED' },
    });
    await expect(
      assertOperationBaseCurrent(
        prisma(),
        'classes' as any,
        'r1',
        'tn',
        '2026-02-01T00:00:00Z',
        true,
      ),
    ).rejects.toMatchObject({
      response: { code: 'SYNC.BASE_VERSION.STALE' },
      details: { server_id: 'r1', server_updated_at: T.toISOString() },
    });
    await expect(
      assertOperationBaseCurrent(
        prisma(),
        'classes' as any,
        'r1',
        'tn',
        T.toISOString(),
        true,
      ),
    ).resolves.toBeUndefined();
  });
});

describe('readConflictServerRecord', () => {
  it('reads attendance with its entries and never echoes tenant_id', async () => {
    const p = prisma({ id: 'a1', tenant_id: 'tn', attendance_entries: [] });
    await expect(
      readConflictServerRecord(p, 'attendance_records' as any, 'a1', 'tn'),
    ).resolves.toEqual({ id: 'a1', attendance_entries: [] });
    expect(p.attendance_records.findFirst.mock.calls[0][0].where).toEqual({
      id: 'a1',
      tenant_id: 'tn',
    });
  });

  it('reads grades as stored, tenant-scoped, without tenant_id', async () => {
    const p = prisma({ id: 'g1', tenant_id: 'tn', withdrawn_at: 'x' });
    await expect(
      readConflictServerRecord(p, 'grades' as any, 'g1', 'tn'),
    ).resolves.toEqual({ id: 'g1', withdrawn_at: 'x' });
    expect(p.grades.findFirst).toHaveBeenCalledWith({
      where: { id: 'g1', tenant_id: 'tn' },
    });
  });

  it('returns null for a missing record and for tables without a conflict read', async () => {
    await expect(
      readConflictServerRecord(prisma(null), 'grades' as any, 'g1', 'tn'),
    ).resolves.toBeNull();
    await expect(
      readConflictServerRecord(prisma(), 'classes' as any, 'c1', 'tn'),
    ).resolves.toBeNull();
  });
});
