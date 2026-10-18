import { PrismaService } from '../prisma/prisma.service';
import { claimCommDailySlot } from './comm-send-governance.helper';

describe('claimCommDailySlot', () => {
  const queryRaw = jest.fn();
  const prisma = { $queryRaw: queryRaw } as unknown as PrismaService;
  const args = {
    tenantId: 'tenant-1',
    userId: 'user-1',
    channel: 'sms',
    limit: 1,
    nowMs: Date.parse('2026-08-10T12:00:00.000Z'),
  };

  beforeEach(() => jest.clearAllMocks());

  it('claims a slot with one atomic, cap-conditional Postgres upsert', async () => {
    queryRaw.mockResolvedValue([{ count: 1 }]);

    await expect(claimCommDailySlot(prisma, args)).resolves.toBe(true);

    const sql = queryRaw.mock.calls[0][0];
    const text = sql.strings.join('');
    expect(text).toContain('INSERT INTO public.rate_limit');
    expect(text).toContain('ON CONFLICT (identifier, window_start)');
    expect(text).toContain('WHERE public.rate_limit.count +');
    expect(text).toContain('<=');
    expect(sql.values[0]).toBe('comm:daily:tenant-1:user-1:sms');
    expect(sql.values).toContain(1);
  });

  it('reserves the exact recipient count under the same atomic cap', async () => {
    queryRaw.mockResolvedValue([{ count: 10 }]);

    await expect(
      claimCommDailySlot(prisma, { ...args, limit: 10, slotCount: 4 }),
    ).resolves.toBe(true);

    const sql = queryRaw.mock.calls[0][0];
    expect(sql.values.filter((value: unknown) => value === 4)).toHaveLength(3);
    expect(sql.values).toContain(10);
  });

  it('reports exhaustion when the conditional upsert returns no row', async () => {
    queryRaw.mockResolvedValue([]);
    await expect(claimCommDailySlot(prisma, args)).resolves.toBe(false);
  });

  it('treats an explicit zero cap as no permitted sends without writing', async () => {
    await expect(
      claimCommDailySlot(prisma, { ...args, limit: 0 }),
    ).resolves.toBe(false);
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('does not insert an initial batch larger than the cap', async () => {
    await expect(
      claimCommDailySlot(prisma, { ...args, limit: 3, slotCount: 4 }),
    ).resolves.toBe(false);
    expect(queryRaw).not.toHaveBeenCalled();
  });
});
