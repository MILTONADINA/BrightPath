import { Test, TestingModule } from '@nestjs/testing';
import { MessagesInboxQueryService } from './messages-inbox-query.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * features/feature-09 FR-014 (BP-COMMS-READ-ACK-001, AC
 * BP-COMMS-READ-ACK-AC-001). A recipient read acknowledgement is per recipient
 * row, scoped to tenant and message, and is not delivery evidence. Driven
 * through the real service with a mocked Prisma client.
 */

describe('FR-014 BP-COMMS-READ-ACK-AC-001: per-recipient read acknowledgement', () => {
  let service: MessagesInboxQueryService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    messages: { findFirst: jest.Mock };
    message_recipients: { findMany: jest.Mock };
  };

  const SENT_AT = new Date('2026-04-01T08:00:00Z');
  const READ_AT = new Date('2026-04-01T09:30:00Z');

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-1' }),
      },
      messages: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'm-1',
          sent_at: SENT_AT,
          created_at: SENT_AT,
        }),
      },
      message_recipients: { findMany: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagesInboxQueryService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MessagesInboxQueryService);
  });

  afterEach(() => jest.clearAllMocks());

  it('a read by one recipient does not mark another recipient row or the message read', async () => {
    prisma.message_recipients.findMany.mockResolvedValue([
      { id: 'mr-1', recipient_id: 'r-1', read_at: READ_AT },
      { id: 'mr-2', recipient_id: 'r-2', read_at: null },
      { id: 'mr-3', recipient_id: 'r-3', read_at: null },
    ]);

    const rows = await service.deliveryStatus('sender-1', 'm-1');

    expect(rows.map((r) => [r.recipient_id, r.status])).toEqual([
      ['r-1', 'read'],
      ['r-2', 'sent'],
      ['r-3', 'sent'],
    ]);
    expect(rows[1]).toMatchObject({ read_at: null, delivered_at: null });
  });

  it('read time is not reported as delivery: a read row has delivered_at null', async () => {
    prisma.message_recipients.findMany.mockResolvedValue([
      { id: 'mr-1', recipient_id: 'r-1', read_at: READ_AT },
    ]);

    const [row] = await service.deliveryStatus('sender-1', 'm-1');

    expect(row.status).toBe('read');
    expect(row.read_at).toBe(READ_AT.toISOString());
    expect(row.delivered_at).toBeNull();
  });

  it('only the sender sees recipient rows; a recipient or outsider gets an empty list', async () => {
    prisma.messages.findFirst.mockResolvedValue(null);

    const rows = await service.deliveryStatus('r-2', 'm-1');

    expect(rows).toEqual([]);
    expect(prisma.messages.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'm-1', tenant_id: 't-1', sender_id: 'r-2' },
      }),
    );
    expect(prisma.message_recipients.findMany).not.toHaveBeenCalled();
  });

  it('scopes the recipient read to the tenant and message and excludes revoked recipient rows', async () => {
    prisma.message_recipients.findMany.mockResolvedValue([]);

    await service.deliveryStatus('sender-1', 'm-1');

    expect(prisma.message_recipients.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { message_id: 'm-1', tenant_id: 't-1', deleted_at: null },
      }),
    );
  });

  it('an unread row never reports read, whatever its status history', async () => {
    prisma.message_recipients.findMany.mockResolvedValue([
      { id: 'mr-2', recipient_id: 'r-2', read_at: null },
    ]);

    const [row] = await service.deliveryStatus('sender-1', 'm-1');

    expect(row.status).toBe('sent');
    expect(row.read_at).toBeNull();
    expect(row.delivered_at).toBeNull();
  });
});
