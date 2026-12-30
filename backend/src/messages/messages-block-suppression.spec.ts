import { MessagesConversationsService } from './messages-conversations.service';
import { countUnreadConversationMessages } from './messages-conversation-list-page.helper';
import {
  notifyConversationRecipients,
  recordBlockSuppressions,
} from './messages-send-suppression.helper';

/**
 * features/feature-09 FR-001 / US-09.1 (BP-COMMS-BLOCK-AC-001): "new delivery stops".
 * A suppressed message is recorded once per blocking recipient, never notified to
 * them and excluded from their reads and unread counts; every other reader is
 * unaffected.
 */

const TENANT = 'tenant-1';
const CONVERSATION = 'conversation-1';
const READER = 'reader-1';
const SENDER = 'sender-1';

describe('FR-001 US-09.1 suppressed messages are excluded from the blocking reader', () => {
  it('lists messages with a per-reader suppression predicate', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      conversation_participants: {
        findFirst: jest.fn().mockResolvedValue({ user_id: READER }),
        // FR-001 history visibility: no other counterparts.
        findMany: jest.fn().mockResolvedValue([]),
      },
      conversation_messages: { findMany },
      // FR-028 current-reader re-check and FR-001 hidden counterparts.
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    const service = new MessagesConversationsService(
      prisma as never,
      {} as never,
    );

    await service.listMessages(
      { conversationId: CONVERSATION } as never,
      READER,
      TENANT,
    );

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          conversation_id: CONVERSATION,
          suppressions: { none: { recipient_id: READER } },
        }),
      }),
    );
  });

  it('excludes suppressed messages from the unread count', async () => {
    const queryRaw = jest.fn().mockResolvedValue([{ unread: 0 }]);

    // FR-001: the per-sender counts are then filtered by the hidden-counterpart
    // check (no active block, no counterpart roles here).
    await countUnreadConversationMessages(
      {
        $queryRaw: queryRaw,
        comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
        user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      } as never,
      READER,
      TENANT,
    );

    const sql = (
      queryRaw.mock.calls[0][0] as { join: (s: string) => string }
    ).join(' ');
    expect(sql).toContain('comm_message_suppressions');
    expect(queryRaw.mock.calls[0]).toContain(READER);
  });

  it('records one suppression row per suppressed recipient and none when nobody is suppressed', async () => {
    const createMany = jest.fn().mockResolvedValue({ count: 2 });
    const tx = { comm_message_suppressions: { createMany } };

    await recordBlockSuppressions(tx as never, {
      tenantId: TENANT,
      conversationId: CONVERSATION,
      messageId: 'message-1',
      recipientIds: new Set(['blocker-1', 'blocker-2']),
    });
    await recordBlockSuppressions(tx as never, {
      tenantId: TENANT,
      conversationId: CONVERSATION,
      messageId: 'message-2',
      recipientIds: new Set(),
    });

    expect(createMany).toHaveBeenCalledTimes(1);
    expect(createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          recipient_id: 'blocker-1',
          reason: 'blocked',
          message_id: 'message-1',
        }),
        expect.objectContaining({
          recipient_id: 'blocker-2',
          reason: 'blocked',
          message_id: 'message-1',
        }),
      ],
    });
  });

  it('sends no push notification to a suppressed recipient and still notifies the others', async () => {
    const prisma = {
      conversation_participants: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'p1', user_id: SENDER },
          { id: 'p2', user_id: 'blocker-1' },
          { id: 'p3', user_id: 'member-1' },
        ]),
      },
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ full_name: 'Sender' }),
      },
    };
    const sendNotification = jest.fn().mockResolvedValue(undefined);

    await notifyConversationRecipients(
      prisma as never,
      { sendNotification } as never,
      {
        conversationId: CONVERSATION,
        senderId: SENDER,
        tenantId: TENANT,
        content: 'Hello',
      },
      new Set(['blocker-1']),
    );

    // INV-TENANCY-001: the sender's display name is read inside the tenant.
    expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: SENDER, tenant_id: TENANT },
      select: { full_name: true },
    });
    expect(sendNotification).toHaveBeenCalledTimes(1);
    expect(sendNotification).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'member-1' }),
    );
  });
});
