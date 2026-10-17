import { loadParentConsentPage } from './parents-consent-page.helper';

describe('loadParentConsentPage', () => {
  const findMany = jest.fn();
  const count = jest.fn();
  const prisma = {
    parental_consents: { findMany, count },
  };

  beforeEach(() => jest.clearAllMocks());

  it('returns a bounded, tenant-and-school-scoped page with portal student shape', async () => {
    const student = { first_name: 'Amina', last_name: 'Diallo' };
    findMany.mockResolvedValue([
      { id: 'consent-c', students: student },
      { id: 'consent-b', students: student },
      { id: 'consent-a', students: student },
    ]);
    count.mockResolvedValue(3);

    const page = await loadParentConsentPage(
      prisma as never,
      'tenant-a',
      'parent-a',
      { limit: 2, studentId: 'student-a' },
      ['school-a'],
    );

    expect(page.data).toEqual([
      { id: 'consent-c', student },
      { id: 'consent-b', student },
    ]);
    expect(page.meta).toMatchObject({
      total: 3,
      limit: 2,
      hasMore: true,
      nextCursor: expect.any(String),
    });
    expect(findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-a',
        parent_id: 'parent-a',
        student_id: 'student-a',
        students: { organization_id: { in: ['school-a'] } },
      },
      include: {
        students: { select: { first_name: true, last_name: true } },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: 3,
    });
    expect(count).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-a',
        parent_id: 'parent-a',
        student_id: 'student-a',
        students: { organization_id: { in: ['school-a'] } },
      },
    });
  });

  it('uses the first unseen row as an inclusive continuation', async () => {
    findMany
      .mockResolvedValueOnce([
        { id: 'consent-b', students: null },
        { id: 'consent-a', students: null },
      ])
      .mockResolvedValueOnce([]);
    count.mockResolvedValue(2);

    const first = await loadParentConsentPage(
      prisma as never,
      'tenant-a',
      'parent-a',
      { limit: 1 },
    );
    await loadParentConsentPage(prisma as never, 'tenant-a', 'parent-a', {
      limit: 1,
      after: first.meta.nextCursor ?? undefined,
    });

    expect(findMany.mock.calls[1][0]).toEqual(
      expect.objectContaining({
        where: { tenant_id: 'tenant-a', parent_id: 'parent-a' },
        cursor: { id: 'consent-a' },
        skip: 0,
        take: 2,
      }),
    );
  });

  it('clamps direct-call page limits to the documented one-to-100 range', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);

    const minimum = await loadParentConsentPage(
      prisma as never,
      'tenant-a',
      'parent-a',
      { limit: 0 },
    );
    const maximum = await loadParentConsentPage(
      prisma as never,
      'tenant-a',
      'parent-a',
      { limit: 1_000 },
    );

    expect(minimum.meta.limit).toBe(1);
    expect(maximum.meta.limit).toBe(100);
    expect(findMany.mock.calls.map(([args]) => args.take)).toEqual([2, 101]);
  });
});
