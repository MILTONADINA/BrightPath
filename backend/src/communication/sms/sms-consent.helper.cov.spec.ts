import { dropExplicitSmsOptOuts } from './sms-consent.helper';

describe('dropExplicitSmsOptOuts', () => {
  it('drops revoked and channel opt-outs and keeps unlinked numbers', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        { user_id: 'u1', revoked_at: new Date('2020-01-01T00:00:00Z') },
        { user_id: 'u2', revoked_at: null },
      ]),
      message_opt_ins: {
        findMany: jest.fn().mockResolvedValue([{ user_id: 'u3' }]),
      },
    };
    const kept = await dropExplicitSmsOptOuts(prisma as never, 'tenant-a', [
      { phone: '1', name: 'a', userId: 'u1' },
      { phone: '2', name: 'b', userId: 'u2' },
      { phone: '3', name: 'c', userId: 'u3' },
      { phone: '4', name: 'd', userId: null },
      { phone: '5', name: 'e', userId: '' },
    ]);
    expect(kept.map((row) => row.phone)).toEqual(['2', '4', '5']);
  });

  it('withholds linked recipients when a consent store fails', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockRejectedValue(new Error('down')),
      message_opt_ins: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const kept = await dropExplicitSmsOptOuts(prisma as never, 'tenant-a', [
      { phone: '1', name: 'a', userId: 'u1' },
      { phone: '2', name: 'b', userId: null },
    ]);
    expect(kept.map((row) => row.phone)).toEqual(['2']);
  });

  it('returns unlinked recipients without querying consent', async () => {
    const prisma = {
      $queryRaw: jest.fn(),
      message_opt_ins: { findMany: jest.fn() },
    };
    const kept = await dropExplicitSmsOptOuts(prisma as never, 'tenant-a', [
      { phone: '9', name: 'z', userId: null },
    ]);
    expect(kept).toEqual([{ phone: '9', name: 'z' }]);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
