import { MessagesSendService } from './messages-send.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { ConversationsCrudService } from './conversations-crud.service';
import { appendMessageEdit } from './message-versions/message-edit.helper';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { CONVERSATION_MESSAGE_SANITIZER_VERSION } from './conversation-message-sanitizer.helper';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * features/feature-09 FR-025: rich content passes the versioned sanitizer before
 * it is stored or fanned out, and an attachment is stored only as a confirmed
 * file-lifecycle reference, never as a public or provider URL. Driven through
 * MessagesSendService.sendMessage, appendMessageEdit (POST /messages/:id/versions)
 * and ConversationsCrudService.editMessage (PATCH /conversations/messages/:id)
 * with mocked Prisma clients.
 *
 * NOT_PROVEN for the row (2026-11-27, docs/evidence/comms-row-proofs-20261127.md):
 * the direct-message send and both edit paths are sanitized; announcement,
 * communications-compose, template and legacy message bodies are sanitized since
 * 2026-11-27 (src/communication/fr-025-stored-rich-content.spec.ts), but the HOD
 * announcement path still stores raw content and the row has no requirement id;
 * the attachment identity is still the caller-supplied signed storage
 * path (BP-BLUEPRINT-0062-R02-AC-001 rejects a caller bucket/path as identity);
 * there is no duplicate-link or record-revocation check (BP-FILE-ATTACH-AC-001);
 * and the attachment read path still returns a legacy stored URL and signs the
 * staging object rather than the promoted copy.
 */

const TENANT = 'tenant-1';
const SENDER = 'user-1';
const HOSTILE = 'Hi <script>steal()</script><img src=x onerror=alert(1)> there';

function expectSanitized(stored: string): void {
  expect(stored).not.toMatch(/<\s*\/?\s*(script|img)/i);
  expect(stored).not.toContain('steal()');
  expect(stored).not.toContain('onerror');
  expect(stored).toContain('Hi');
  expect(stored).toContain('there');
}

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

/** Prisma double for the versioned edit path (BP-MESSAGE-EDIT-001). */
function versionedEditPrisma() {
  const message = {
    id: 'm-1',
    tenant_id: TENANT,
    conversation_id: 'c-1',
    sender_id: SENDER,
    content: 'Original text',
    attachments: [],
    is_deleted: false,
  };
  const versions: Record<string, unknown>[] = [];
  const prisma = {
    versions,
    conversation_messages: {
      findFirst: jest.fn(async () => ({ ...message })),
      update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        ...message,
        ...data,
        users: {},
      })),
    },
    conversation_participants: {
      findMany: jest.fn(async () => [{ user_id: SENDER }]),
    },
    conversations: {
      findFirst: jest.fn(async () => ({ is_archived: false })),
    },
    profiles: {
      findFirst: jest.fn(async () => ({ organization_id: 'org-1' })),
    },
    message_versions: {
      findFirst: jest.fn(async () =>
        versions.length ? versions[versions.length - 1] : null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `mv-${versions.length + 1}`, ...data };
        versions.push(row);
        return row;
      }),
    },
    audit_logs: { create: jest.fn(async () => ({})) },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

/** Prisma double for the legacy conversation edit route. */
function legacyEditService() {
  const prisma = {
    $queryRaw: jest.fn(async () => []),
    conversation_messages: {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce({
          id: 'm-2',
          sender_id: SENDER,
          attachments: {},
        })
        .mockResolvedValueOnce({ content: 'before' }),
      update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'm-2',
        ...data,
      })),
    },
    conversation_message_versions: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async () => ({})),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  const conversations = {
    toMessageResponse: jest.fn(async (m: Record<string, unknown>) => m),
  };
  const service = new ConversationsCrudService(
    prisma as never,
    conversations as never,
    {} as MessagesSendService,
    {} as ConversationSendPolicyService,
  );
  return { prisma, service };
}

describe('NOT_PROVEN: BP-COMMS-MESSAGE-LIFECYCLE-001 FR-025 (the row carries no requirement id, and the HOD announcement path in backend/src/hod stores raw content; announcement, compose, template and legacy message bodies are covered in src/communication/fr-025-stored-rich-content.spec.ts): rich content on message send and edit passes the allowlisted versioned sanitizer', () => {
  afterEach(() => jest.clearAllMocks());

  it('stores message content through the versioned sanitizer, with active markup removed', async () => {
    const { prisma, service } = buildService();

    await service.sendMessage(
      {
        conversationId: 'conv-1',
        content: HOSTILE,
        clientMessageId: 'cm-1',
      } as never,
      SENDER,
      TENANT,
    );

    const stored = prisma.conversation_messages.create.mock.calls[0][0].data
      .content as string;
    expectSanitized(stored);
    expect(CONVERSATION_MESSAGE_SANITIZER_VERSION).toBe(2);
  });

  it('a versioned edit stores the sanitized body in the message and in its new version', async () => {
    const prisma = versionedEditPrisma();

    await appendMessageEdit(prisma as never, {
      messageId: 'm-1',
      tenantId: TENANT,
      actorId: SENDER,
      body: HOSTILE,
      baseVersion: 1,
      intentId: undefined,
    });

    const messageContent = prisma.conversation_messages.update.mock.calls[0][0]
      .data.content as string;
    expectSanitized(messageContent);
    const edit = prisma.versions.find((v) => v.kind === 'EDIT')!;
    expectSanitized(edit.content as string);
  });

  it('the legacy conversation edit route stores the sanitized body, not the raw one', async () => {
    const { prisma, service } = legacyEditService();

    await service.editMessage('m-2', { content: HOSTILE }, SENDER, TENANT);

    const stored = prisma.conversation_messages.update.mock.calls[0][0].data
      .content as string;
    expectSanitized(stored);
  });
});

describe('NOT_PROVEN: BP-FILE-ATTACH-001 FR-025 (the attachment identity is still the caller-supplied signed storage path, no duplicate-link or record-revocation check exists, and the read path returns a legacy stored URL and signs the staging object): attachments use the file lifecycle, never a public or provider URL', () => {
  afterEach(() => jest.clearAllMocks());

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

  it('looks the upload up only as a USABLE file of the caller in the caller tenant, and refuses one that is not', async () => {
    const { prisma, service } = buildService();
    // The store answers only what the predicate admits: a QUARANTINED upload of the
    // sender is invisible to a USABLE-only lookup.
    prisma.file_records.findFirst.mockImplementation(
      async ({ where }: { where: Record<string, unknown> }) =>
        where.lifecycle_state === 'USABLE'
          ? null
          : { id: 'file-q', path: 'tenant-1/chat_attachment/2026/q.pdf' },
    );

    await expect(
      service.sendMessage(
        {
          conversationId: 'conv-1',
          content: 'See file',
          attachmentUrl:
            'https://project.supabase.co/storage/v1/object/sign/uploads/tenant-1/chat_attachment/2026/q.pdf?token=t',
          clientMessageId: 'cm-4',
        } as never,
        SENDER,
        TENANT,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });

    expect(prisma.file_records.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          uploaded_by: SENDER,
          category: 'chat_attachment',
          deleted_at: null,
          lifecycle_state: 'USABLE',
        }),
      }),
    );
    expect(prisma.conversation_messages.create).not.toHaveBeenCalled();
  });
});
