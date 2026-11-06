import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { MessagesStatsService } from './messages-stats.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Guards the counters behind GET /communication/messages/stats.
 *
 * Symptom this endpoint fixes: the portal messaging dashboard's four KPI cards
 * (Total / Sent / Received / Unread) rendered 0 for every tenant forever,
 * because `stats` fell through to the `messages/:id` UUID route and every card
 * reads `stats?.x || 0` — so the 400 was swallowed with no error or empty state.
 */
describe('MessagesStatsService', () => {
  let service: MessagesStatsService;

  const prisma = {
    messages: { count: jest.fn() },
    message_recipients: { count: jest.fn() },
  };

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        MessagesStatsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = moduleRef.get(MessagesStatsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('tenant + caller scoping', () => {
    beforeEach(() => {
      prisma.messages.count.mockResolvedValue(12);
      // received = 34, unread = 5 (call order is sent, received, unread)
      prisma.message_recipients.count
        .mockResolvedValueOnce(34)
        .mockResolvedValueOnce(5);
    });

    it('scopes the sent count by BOTH tenant_id and sender_id', async () => {
      await service.getStats('u1', 't1');

      // Prisma connects as service_role and bypasses RLS, so this explicit
      // tenant_id is the ONLY isolation on the sent side.
      expect(prisma.messages.count).toHaveBeenCalledWith({
        where: { tenant_id: 't1', sender_id: 'u1' },
      });
    });

    it('scopes received via the messages relation and excludes soft-deleted rows', async () => {
      await service.getStats('u1', 't1');

      expect(prisma.message_recipients.count).toHaveBeenNthCalledWith(1, {
        where: {
          recipient_id: 'u1',
          deleted_at: null,
          messages: { tenant_id: 't1' },
          users: { tenant_id: 't1' },
        },
      });
    });

    it('counts unread as the received set narrowed to read_at IS NULL', async () => {
      await service.getStats('u1', 't1');

      expect(prisma.message_recipients.count).toHaveBeenNthCalledWith(2, {
        where: {
          recipient_id: 'u1',
          deleted_at: null,
          read_at: null,
          messages: { tenant_id: 't1' },
          users: { tenant_id: 't1' },
        },
      });
    });

    it('scopes recipients through both owning relations', async () => {
      await service.getStats('u1', 't1');

      // The recipient tenant copy is nullable for legacy rows, but new writes
      // stamp it; the relation checks are the independent ownership proofs.
      expect(prisma.message_recipients.count.mock.calls.length).toBeGreaterThan(
        0,
      );
      for (const call of prisma.message_recipients.count.mock.calls) {
        expect(call[0].where).toHaveProperty('users', { tenant_id: 't1' });
        expect(call[0].where.messages).toEqual({ tenant_id: 't1' });
      }
    });

    it('returns total as sent + received (received, not unread)', async () => {
      await expect(service.getStats('u1', 't1')).resolves.toEqual({
        sent: 12,
        received: 34,
        unread: 5,
        total: 46,
      });
    });
  });

  describe('fails closed without a full principal', () => {
    // The controller refuses a missing tenant_id. An empty string reaching
    // a @db.Uuid column is a Postgres cast error -> 500, and a missing tenant
    // claim means there is no mailbox to summarise in the first place.
    it.each([
      ['empty tenantId', 'u1', ''],
      ['empty userId', '', 't1'],
      ['both empty', '', ''],
    ])('rejects %s with 403 and issues no query', async (_label, uid, tid) => {
      await expect(service.getStats(uid, tid)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.messages.count).not.toHaveBeenCalled();
      expect(prisma.message_recipients.count).not.toHaveBeenCalled();
    });
  });

  it('reports genuine zero activity as zeros (not a swallowed failure)', async () => {
    prisma.messages.count.mockResolvedValue(0);
    prisma.message_recipients.count.mockResolvedValue(0);

    await expect(service.getStats('u1', 't1')).resolves.toEqual({
      sent: 0,
      received: 0,
      unread: 0,
      total: 0,
    });
  });
});
