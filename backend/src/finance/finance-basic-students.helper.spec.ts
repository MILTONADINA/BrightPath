import { listBasicStudents } from './finance-basic-students.helper';

const row = (id: string, day: number) => ({
  id,
  admission_number: `ADM-${id}`,
  first_name: 'Ada',
  last_name: id,
  created_at: new Date(`2026-08-${String(day).padStart(2, '0')}T00:00:00Z`),
  profiles: { full_name: `Ada ${id}` },
});

describe('listBasicStudents', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    students: { findMany: jest.fn(), count: jest.fn() },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-a' });
    prisma.students.count.mockResolvedValue(2001);
  });

  it('returns a scoped authoritative page past the old 2000-row selector cap', async () => {
    prisma.students.findMany.mockResolvedValue([
      row('s1', 3),
      row('s2', 2),
      row('s3', 1),
    ]);

    const result = await listBasicStudents(
      prisma as never,
      'actor-a',
      { tenantWide: false, organizationIds: ['school-a'] },
      { limit: 2 },
    );

    expect(result).toMatchObject({
      data: [{ id: 's1' }, { id: 's2' }],
      meta: { total: 2001, limit: 2, hasMore: true },
    });
    expect(prisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-a',
          deleted_at: null,
          AND: expect.arrayContaining([
            { organization_id: { in: ['school-a'] } },
          ]),
        }),
        take: 3,
        orderBy: [{ last_name: 'asc' }, { first_name: 'asc' }, { id: 'asc' }],
      }),
    );
  });

  it('preserves the legacy direct-service array result', async () => {
    prisma.students.findMany.mockResolvedValue([row('s1', 1)]);
    await expect(
      listBasicStudents(prisma as never, 'actor-a'),
    ).resolves.toEqual([
      {
        id: 's1',
        admission_number: 'ADM-s1',
        profiles: { full_name: 'Ada s1' },
      },
    ]);
    expect(prisma.students.count).not.toHaveBeenCalled();
  });

  it('returns an empty page without querying cross-tenant rows', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

    await expect(
      listBasicStudents(prisma as never, 'actor-a', undefined, { limit: 100 }),
    ).resolves.toEqual({
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
    });
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });
});
