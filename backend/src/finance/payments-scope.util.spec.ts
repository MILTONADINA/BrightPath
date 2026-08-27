import { buildCreatedAtRange, csv } from './payments-scope.util';

describe('buildCreatedAtRange', () => {
  const prisma = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
  };

  beforeEach(() => jest.clearAllMocks());

  it('returns undefined when no bounds are supplied', async () => {
    await expect(
      buildCreatedAtRange(prisma as never, 'tenant-a'),
    ).resolves.toBeUndefined();
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
  });

  it('maps inclusive date-only bounds through the tenant calendar', async () => {
    const range = (await buildCreatedAtRange(
      prisma as never,
      'tenant-a',
      '2026-03-01',
      '2026-03-31',
    ))!;

    // Nairobi is UTC+3: local March begins at 21:00Z on February 28, and the
    // inclusive final day is represented by a half-open next-midnight bound.
    expect((range.gte as Date).toISOString()).toBe('2026-02-28T21:00:00.000Z');
    expect((range.lt as Date).toISOString()).toBe('2026-03-31T21:00:00.000Z');
    expect(range.lte).toBeUndefined();
  });

  it('leaves an end_date that already carries a time component untouched', async () => {
    const range = (await buildCreatedAtRange(
      prisma as never,
      'tenant-a',
      undefined,
      '2026-03-31T09:00:00Z',
    ))!;
    expect((range.lte as Date).getTime()).toBe(
      new Date('2026-03-31T09:00:00Z').getTime(),
    );
    expect(range.gte).toBeUndefined();
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
  });

  it('rejects reversed date-only bounds instead of reporting a genuine empty cohort', async () => {
    await expect(
      buildCreatedAtRange(
        prisma as never,
        'tenant-a',
        '2026-03-31',
        '2026-03-01',
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('compares qualified instants, not their misleading lexical order', async () => {
    await expect(
      buildCreatedAtRange(
        prisma as never,
        'tenant-a',
        '2026-03-01T23:30:00-02:00',
        '2026-03-02T01:00:00Z',
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe('csv', () => {
  it('splits a comma list into an in-filter and keeps a single token as equality', () => {
    expect(csv('pending,processing')).toEqual({
      in: ['pending', 'processing'],
    });
    expect(csv('pending')).toBe('pending');
  });
});
