jest.mock('./conversation-recipient-directory.helper', () => ({
  listAuthorizedRelationshipConversationRecipientIds: jest.fn(),
}));
import { ErrorCode } from '../common/errors/error-codes';
import { listAuthorizedRelationshipConversationRecipientIds } from './conversation-recipient-directory.helper';
import { conversationRelationshipsCurrent } from './conversation-relationship-current.helper';
import { currentlyAllowedSearchRows } from './messages-search-relationship.helper';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';

const authorized =
  listAuthorizedRelationshipConversationRecipientIds as jest.Mock;

function prisma() {
  return {
    user_roles: {
      findMany: jest.fn((args: { where: { user_id: unknown } }) =>
        typeof args.where.user_id === 'string'
          ? Promise.resolve([{ role: 'parent', organization_id: 'o1' }])
          : Promise.resolve([
              { user_id: 'teacher-a', role: 'teacher' },
              { user_id: 'teacher-b', role: 'teacher' },
            ]),
      ),
    },
    conversation_participants: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'p1', user_id: 'teacher-b' }]),
      findFirst: jest.fn().mockResolvedValue({ id: 'p0' }),
    },
  };
}

const message = (id: string, sender: string, recipients: string[]) => ({
  id,
  tenant_id: 't1',
  sender_id: sender,
  subject: 's',
  body: 'b',
  parent_message_id: null,
  created_at: new Date('2026-11-12T08:00:00Z'),
  users: null,
  message_recipients: recipients.map((r) => ({
    recipient_id: r,
    read_at: null,
    archived_at: null,
    users: null,
  })),
});

describe('BP-MESSAGE-DIRECT-001 FR-028 after a relationship is revoked search and reload return only current data and one local message replays to one append', () => {
  beforeEach(() => authorized.mockResolvedValue(['teacher-a']));
  afterEach(() => jest.clearAllMocks());

  it('BP-MESSAGE-DIRECT-001 FR-028: search after revocation returns a bare list of currently allowed hits with the revoked party stripped', async () => {
    const rows = [
      message('m1', 'teacher-a', ['parent']),
      message('m2', 'teacher-b', ['parent']),
      message('m3', 'parent', ['teacher-a', 'teacher-b']),
    ];
    const allowed = await currentlyAllowedSearchRows(
      prisma() as never,
      't1',
      'parent',
      rows,
    );
    expect(Array.isArray(allowed)).toBe(true);
    expect(allowed.map((m) => m.id)).toEqual(['m1', 'm3']);
    expect(JSON.stringify(allowed)).not.toContain('teacher-b');
  });

  it('BP-MESSAGE-DIRECT-001 FR-028: historical conversation reload is refused once a participant relationship was revoked', async () => {
    expect(
      await conversationRelationshipsCurrent(
        prisma() as never,
        'c1',
        'parent',
        't1',
      ),
    ).toBe(false);
    await expect(
      new MessagesConversationsService(
        prisma() as never,
        {} as never,
      ).verifyCurrentReader('c1', 'parent', 't1'),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  });

  it('BP-MESSAGE-DIRECT-001 FR-028: a replayed local message with the same clientMessageId returns the stored append and writes nothing', async () => {
    const stored = {
      id: 'msg-1',
      conversation_id: 'c1',
      sender_id: 'parent',
      content: 'hello',
      message_type: 'text',
      attachments: { clientMessageId: 'local-1' },
      created_at: new Date('2026-11-12T08:00:00Z'),
      users: null,
    };
    const create = jest.fn();
    const db = {
      // FR-006: the replayed message is neither restricted nor restored.
      comm_moderation_restrictions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      comm_message_reports: { findMany: jest.fn().mockResolvedValue([]) },
      conversation_participants: {
        findFirst: jest.fn().mockResolvedValue({ id: 'p0' }),
      },
      conversation_messages: {
        findFirst: jest.fn().mockResolvedValue(stored),
        create,
      },
      // FR-006: a replay is projected for the viewer; nothing is restricted.
      comm_moderation_restrictions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      comm_message_reports: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(),
    };
    const conversations = new MessagesConversationsService(
      db as never,
      {} as never,
    );
    const sendPolicy = {
      requireSender: jest.fn().mockResolvedValue(undefined),
      assertCanSend: jest.fn(),
    };
    const service = new MessagesSendService(
      db as never,
      { notify: jest.fn() } as never,
      conversations,
      sendPolicy as never,
    );
    const view = await service.sendMessage(
      {
        conversationId: 'c1',
        content: 'hello',
        clientMessageId: 'local-1',
      } as never,
      'parent',
      't1',
    );
    expect(view.id).toBe('msg-1');
    expect(
      db.conversation_messages.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      sender_id: 'parent',
      conversation_id: 'c1',
    });
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(sendPolicy.assertCanSend).not.toHaveBeenCalled();
  });
});
