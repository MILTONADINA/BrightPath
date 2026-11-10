import { MessagesSendService } from './messages-send.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { CONVERSATION_MESSAGE_SANITIZER_VERSION } from './conversation-message-sanitizer.helper';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * features/feature-09 FR-025: rich content passes the versioned sanitizer before
 * it is stored or fanned out, and an attachment is stored only as a confirmed
 * file-lifecycle reference, never as a public or provider URL. Driven through
 * MessagesSendService.sendMessage with a mocked Prisma client.
 */

const TENANT = 'tenant-1';
const SENDER = 'user-1';

function buildService() {
  const prisma = {
    conversation_messages: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'msg-1',
        conversation_id: data.conversation_id,
        sender_id: data.sender_id,
        content: data.content,
        message_type: 'text',
        reply_to_id: null,
        is_edited: false,
        attachments: data.attachments,
        created_at: new Date('2026-06-01T08:00:00Z'),
        updated_at: new Date('2026-06-01T08:00:00Z'),
        users: null,
      })),
    },
    conversations: { update: jest.fn().mockResolvedValue({}) },
    conversation_participants: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    file_records: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  const conversations = {
    verifyParticipant: jest.fn().mockResolvedValue(undefined),
    toMessageResponse: jest.fn(async (m: Record<string, unknown>) => ({
      id: m.id,
      content: m.content,
      attachmentUrl: null,
    })),
  };
  const sendPolicy = {
    assertCanSend: jest.fn().mockResolvedValue(new Set<string>()),
  };
  const notification = { sendNotification: jest.fn() };
  const service = new MessagesSendService(
    prisma as unknown as PrismaService,
    notification as unknown as NotificationService,
    conversations as unknown as MessagesConversationsService,
    sendPolicy as unknown as ConversationSendPolicyService,
  );
  return { prisma, service };
}

describe('FR-025 rich-content sanitizer and attachment lifecycle', () => {
  afterEach(() => jest.clearAllMocks());

  it('stores message content through the versioned sanitizer, with active markup removed', async () => {
    const { prisma, service } = buildService();

    await service.sendMessage(
      {
        conversationId: 'conv-1',
        content:
          'Hi <script>steal()</script><img src=x onerror=alert(1)> there',
        clientMessageId: 'cm-1',
      } as never,
      SENDER,
      TENANT,
    );

    const stored = prisma.conversation_messages.create.mock.calls[0][0].data
      .content as string;
    expect(stored).not.toMatch(/<\s*\/?\s*(script|img)/i);
    expect(stored).not.toContain('steal()');
    expect(stored).toContain('Hi');
    expect(stored).toContain('there');
    expect(CONVERSATION_MESSAGE_SANITIZER_VERSION).toBe(2);
  });

  it('refuses a public attachment URL before any message is written', async () => {
    const { prisma, service } = buildService();

    await expect(
      service.sendMessage(
        {
          conversationId: 'conv-1',
          content: 'See file',
          attachmentUrl: 'https://cdn.example.com/public/report.pdf',
          clientMessageId: 'cm-2',
        } as never,
        SENDER,
        TENANT,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });

    expect(prisma.conversation_messages.create).not.toHaveBeenCalled();
    expect(prisma.file_records.findFirst).not.toHaveBeenCalled();
  });

  it('stores a confirmed file-lifecycle attachment as a file id only', async () => {
    const { prisma, service } = buildService();
    prisma.file_records.findFirst.mockResolvedValue({
      id: 'file-9',
      path: 'tenant-1/chat_attachment/2026/a.pdf',
    });

    await service.sendMessage(
      {
        conversationId: 'conv-1',
        content: 'See file',
        attachmentUrl:
          'https://project.supabase.co/storage/v1/object/sign/uploads/tenant-1/chat_attachment/2026/a.pdf?token=t',
        clientMessageId: 'cm-3',
      } as never,
      SENDER,
      TENANT,
    );

    const attachments = prisma.conversation_messages.create.mock.calls[0][0]
      .data.attachments as Record<string, unknown>;
    expect(attachments).toMatchObject({ fileId: 'file-9' });
    expect(attachments).not.toHaveProperty('url');
  });
});
