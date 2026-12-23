import { SmsMessagesService } from './sms-messages.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('SmsMessagesService', () => {
  let service: SmsMessagesService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    broadcast_logs: { findMany: jest.fn(), aggregate: jest.fn() },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SmsMessagesService(prisma as unknown as PrismaService);
  });

  const withTenant = (tenant: string | null) =>
    prisma.profiles.findUnique.mockResolvedValue(
      tenant ? { tenant_id: tenant } : null,
    );

  describe('messages', () => {
    it('returns [] when the user has no tenant', async () => {
      withTenant(null);
      expect(await service.messages('u1', {})).toEqual([]);
      expect(prisma.broadcast_logs.findMany).not.toHaveBeenCalled();
    });

    it('scopes by tenant + sms type and maps rows', async () => {
      withTenant('t1');
      const now = new Date('2026-01-02T03:04:05.000Z');
      prisma.broadcast_logs.findMany.mockResolvedValue([
        {
          id: 'b1',
          tenant_id: 't1',
          content: 'Hi',
          template_id: 'tmpl1',
          initiated_by: 'staff1',
          sent_count: 3,
          delivered_count: 2,
          failed_count: 0,
          sent_at: now,
          created_at: now,
          updated_at: now,
        },
      ]);
      const res = await service.messages('u1', { limit: 10 });
      expect(prisma.broadcast_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', broadcast_type: 'sms' },
          take: 10,
        }),
      );
      expect(res[0]).toEqual({
        id: 'b1',
        tenant_id: 't1',
        recipient_type: 'custom',
        phone_number: '',
        message: 'Hi',
        status: 'delivered',
        sent_at: now.toISOString(),
        template_id: 'tmpl1',
        sent_by: 'staff1',
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
      });
    });

    it('caps limit at 100 (FR-014) and defaults to 100', async () => {
      withTenant('t1');
      prisma.broadcast_logs.findMany.mockResolvedValue([]);
      await service.messages('u1', { limit: 99999 });
      expect(prisma.broadcast_logs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
      await service.messages('u1', {});
      expect(prisma.broadcast_logs.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({ take: 100 }),
      );
    });

    it('derives every status branch and handles null columns', async () => {
      withTenant('t1');
      prisma.broadcast_logs.findMany.mockResolvedValue([
        { id: 'sent', sent_count: 1, delivered_count: 0, failed_count: 0 },
        { id: 'failed', sent_count: 0, delivered_count: 0, failed_count: 5 },
        {
          id: 'pending',
          sent_count: null,
          delivered_count: null,
          failed_count: null,
        },
      ]);
      const res = await service.messages('u1', {});
      expect(res.map((m) => m.status)).toEqual(['sent', 'failed', 'pending']);
      // null content/template/initiated_by/sent_at/created_at/updated_at
      expect(res[2]).toMatchObject({
        message: '',
        template_id: undefined,
        sent_by: undefined,
        sent_at: undefined,
        created_at: new Date(0).toISOString(),
        updated_at: new Date(0).toISOString(),
      });
    });

    it('filters by derived status when requested', async () => {
      withTenant('t1');
      prisma.broadcast_logs.findMany.mockResolvedValue([
        { id: 'b', sent_count: 0, delivered_count: 0, failed_count: 1 },
      ]);
      const res = await service.messages('u1', { status: 'failed' });
      expect(res.map((m) => m.id)).toEqual(['b']);
      expect(
        JSON.stringify(prisma.broadcast_logs.findMany.mock.calls[0][0].where),
      ).toContain('failed_count');
    });

    const deliveredNotPositive = {
      OR: [{ delivered_count: null }, { delivered_count: { lte: 0 } }],
    };
    const sentNotPositive = {
      OR: [{ sent_count: null }, { sent_count: { lte: 0 } }],
    };
    it.each([
      ['delivered', { delivered_count: { gt: 0 } }],
      ['sent', { AND: [deliveredNotPositive, { sent_count: { gt: 0 } }] }],
      [
        'pending',
        {
          AND: [
            deliveredNotPositive,
            sentNotPositive,
            { OR: [{ failed_count: null }, { failed_count: { lte: 0 } }] },
          ],
        },
      ],
    ] as const)(
      'pushes the derived %s predicate into the capped database query',
      async (status, predicate) => {
        withTenant('t1');
        prisma.broadcast_logs.findMany.mockResolvedValue([]);

        await service.messages('u1', { status });

        const where =
          prisma.broadcast_logs.findMany.mock.calls[0][0].where.AND[0];
        expect(where).toEqual(predicate);
      },
    );

    it('INV-TRUTH-004: status filtering happens before the requested limit', async () => {
      withTenant('t1');
      const delivered = Array.from({ length: 100 }, (_, i) => ({
        id: `delivered-${i}`,
        tenant_id: 't1',
        sent_count: 1,
        delivered_count: 1,
        failed_count: 0,
      }));
      const lateFailed = {
        id: 'failed-after-old-cap',
        tenant_id: 't1',
        sent_count: 0,
        delivered_count: 0,
        failed_count: 1,
      };
      prisma.broadcast_logs.findMany.mockImplementationOnce(async (args) => {
        const pushedDown = JSON.stringify(args.where).includes(
          '"failed_count":{"gt":0}',
        );
        const selected = pushedDown ? [lateFailed] : [...delivered, lateFailed];
        return selected.slice(0, args.take);
      });

      const result = await service.messages('u1', {
        status: 'failed',
        limit: 100,
      });

      expect(result.map((item) => item.id)).toEqual(['failed-after-old-cap']);
    });
  });

  describe('stats', () => {
    it('returns zeros when the user has no tenant', async () => {
      withTenant(null);
      expect(await service.stats('u1')).toEqual({
        total: 0,
        sent: 0,
        delivered: 0,
        failed: 0,
        pending: 0,
      });
      expect(prisma.broadcast_logs.aggregate).not.toHaveBeenCalled();
    });

    it('aggregates counters and derives pending', async () => {
      withTenant('t1');
      prisma.broadcast_logs.aggregate.mockResolvedValue({
        _sum: {
          recipient_count: 100,
          sent_count: 60,
          delivered_count: 55,
          failed_count: 10,
        },
      });
      expect(await service.stats('u1')).toEqual({
        total: 100,
        sent: 60,
        delivered: 55,
        failed: 10,
        pending: 30,
      });
    });

    it('clamps pending at 0 and coalesces null sums', async () => {
      withTenant('t1');
      prisma.broadcast_logs.aggregate.mockResolvedValue({
        _sum: {
          recipient_count: null,
          sent_count: null,
          delivered_count: null,
          failed_count: null,
        },
      });
      expect(await service.stats('u1')).toEqual({
        total: 0,
        sent: 0,
        delivered: 0,
        failed: 0,
        pending: 0,
      });
    });
  });
});
