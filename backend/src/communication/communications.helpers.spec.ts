import { PrismaService } from '../prisma/prisma.service';
import {
  fetchSenderProfiles,
  fetchRecipientCounts,
  toCommunicationDetails,
  toInboxMessage,
  CommRow,
} from './communications.helpers';

const commRow = (over: Partial<CommRow> = {}): CommRow =>
  ({
    id: 'c-1',
    tenant_id: 't-1',
    subject: 'Subj',
    body: 'Body',
    type: 'email',
    sender_id: 's-1',
    priority: null,
    status: 'sent',
    scheduled_at: null,
    sent_at: new Date('2026-06-05T10:00:00.000Z'),
    created_at: new Date('2026-06-05T09:00:00.000Z'),
    updated_at: new Date('2026-06-05T09:30:00.000Z'),
    ...over,
  }) as CommRow;

describe('communications.helpers', () => {
  describe('fetchSenderProfiles', () => {
    it('short-circuits on empty ids', async () => {
      const prisma = {
        profiles: { findMany: jest.fn() },
      } as unknown as PrismaService;
      const map = await fetchSenderProfiles(prisma, 't-1', ['', '']);
      expect(map.size).toBe(0);
      expect(prisma.profiles.findMany as jest.Mock).not.toHaveBeenCalled();
    });
    it('maps profiles by id', async () => {
      const prisma = {
        profiles: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { id: 's-1', full_name: 'Ada', avatar_url: null },
            ]),
        },
      } as unknown as PrismaService;
      const map = await fetchSenderProfiles(prisma, 't-1', ['s-1', 's-1']);
      expect(map.get('s-1')).toEqual({ full_name: 'Ada', avatar_url: null });
      expect(prisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: ['s-1'] }, tenant_id: 't-1' },
        }),
      );
    });
  });

  describe('fetchRecipientCounts', () => {
    it('returns empty without ids', async () => {
      const prisma = {
        communication_recipients: { groupBy: jest.fn() },
      } as unknown as PrismaService;
      expect((await fetchRecipientCounts(prisma, 't-1', [])).size).toBe(0);
    });
    it('aggregates sent/delivered/failed/other', async () => {
      const prisma = {
        communication_recipients: {
          groupBy: jest.fn().mockResolvedValue([
            {
              communication_id: 'c-1',
              delivery_status: 'sent',
              _count: { _all: 2 },
            },
            {
              communication_id: 'c-1',
              delivery_status: 'delivered',
              _count: { _all: 1 },
            },
            {
              communication_id: 'c-1',
              delivery_status: 'failed',
              _count: { _all: 1 },
            },
            {
              communication_id: 'c-1',
              delivery_status: 'pending',
              _count: { _all: 3 },
            },
          ]),
        },
      } as unknown as PrismaService;
      const counts = await fetchRecipientCounts(prisma, 't-1', ['c-1']);
      expect(counts.get('c-1')).toEqual({ recipients: 7, sent: 3, failed: 1 });
    });
  });

  it('toCommunicationDetails maps row + sender + counts (null-safe)', () => {
    const full = toCommunicationDetails(
      commRow(),
      { full_name: 'Ada', avatar_url: null },
      {
        recipients: 2,
        sent: 1,
        failed: 0,
      },
    );
    expect(full).toMatchObject({
      id: 'c-1',
      body: 'Body',
      status: 'sent',
      _count: { recipients: 2 },
    });
    expect(full.sent_at).toBe('2026-06-05T10:00:00.000Z');

    const bare = toCommunicationDetails(
      commRow({ body: null, status: null, sent_at: null, created_at: null }),
      null,
      { recipients: 0, sent: 0, failed: 0 },
    );
    expect(bare.body).toBe('');
    expect(bare.status).toBe('draft');
    expect(bare.sent_at).toBeNull();
    expect(bare.profiles).toBeNull();
  });

  it('toInboxMessage falls back to "School" without a sender', () => {
    expect(toInboxMessage(commRow(), null).sender_name).toBe('School');
    expect(
      toInboxMessage(commRow(), { full_name: 'Mr T', avatar_url: null })
        .sender_name,
    ).toBe('Mr T');
  });
});
