import { MessagesConversationsService } from './messages-conversations.service';
import { PrismaService } from '../prisma/prisma.service';
import { FilesStorageService } from '../files/files-storage.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PROMOTED_BUCKET } from '../files/file-object-store.port';

/**
 * features/feature-09 FR-002 (BP-COMMS-EMAIL-DISCLOSURE-001, AC
 * BP-COMMS-EMAIL-DISCLOSURE-AC-001): a new chat-attachment download capability
 * is minted only for a caller whose participation is current. Renewal after the
 * participant has left must fail before any storage signing happens. Driven
 * through MessagesConversationsService.listMessages with a mocked Prisma client
 * and storage.
 */

const TENANT = 't-1';
const CONVERSATION = 'c-1';
const SENDER = 'u-sender';
const LEAVER = 'u-leaver';

function buildHarness(participant: Record<string, unknown> | null) {
  const prisma = {
    conversation_participants: {
      findFirst: jest.fn().mockResolvedValue(participant),
      // FR-001 hidden counterparts: the other participants of the thread.
      findMany: jest.fn().mockResolvedValue([]),
    },
    // FR-010 moderation: no live message restriction.
    comm_moderation_restrictions: { findMany: jest.fn().mockResolvedValue([]) },
    // FR-016: no report, so no restored version is projected.
    comm_message_reports: { findMany: jest.fn().mockResolvedValue([]) },
    conversation_messages: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'msg-1',
          conversation_id: CONVERSATION,
          sender_id: SENDER,
          content: 'See attached',
          message_type: 'text',
          created_at: new Date('2026-05-01T10:00:00Z'),
          attachments: { fileId: 'file-1', clientMessageId: 'cm-1' },
          users: { id: SENDER, display_name: 'Sender' },
        },
      ]),
    },
    file_records: {
      findFirst: jest.fn().mockResolvedValue({
        file_name: 'report.pdf',
        category: 'chat_attachment',
        lifecycle_state: 'USABLE',
        promoted_object_ref: 'promoted/t-1/file-1.pdf',
        promoted_digest: 'digest-1',
        verified_digest: 'digest-1',
      }),
    },
    // FR-028 current-reader re-check and FR-001 hidden counterparts: no
    // relationship-bound role and no active block by default.
    user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  const storage = {
    getSignedDownloadUrl: jest
      .fn()
      .mockResolvedValue('https://signed.example/report.pdf?token=short'),
  };
  const service = new MessagesConversationsService(
    prisma as unknown as PrismaService,
    storage as unknown as FilesStorageService,
  );
  return { prisma, storage, service };
}

describe('FR-002 BP-COMMS-EMAIL-DISCLOSURE-AC-001: attachment renewal after revocation', () => {
  afterEach(() => jest.clearAllMocks());

  it('refuses renewal for a participant who has left, before signing any URL', async () => {
    const { prisma, storage, service } = buildHarness(null);

    await expect(
      service.listMessages(
        { conversationId: CONVERSATION } as never,
        LEAVER,
        TENANT,
      ),
    ).rejects.toThrow(DomainException);

    expect(prisma.conversation_participants.findFirst).toHaveBeenCalledWith({
      where: {
        conversation_id: CONVERSATION,
        user_id: LEAVER,
        tenant_id: TENANT,
        left_at: null,
      },
      include: { conversations: { select: { type: true, created_by: true } } },
    });
    expect(prisma.conversation_messages.findMany).not.toHaveBeenCalled();
    expect(prisma.file_records.findFirst).not.toHaveBeenCalled();
    expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
  });

  it('the refusal carries the operation-not-permitted code and no message content', async () => {
    const { service } = buildHarness(null);

    const error = await service
      .listMessages({ conversationId: CONVERSATION } as never, LEAVER, TENANT)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.OPERATION_NOT_PERMITTED,
    );
    expect(JSON.stringify(error)).not.toContain('See attached');
  });

  it('mints a fresh, tenant-scoped attachment URL only for a current participant', async () => {
    const { prisma, storage, service } = buildHarness({ id: 'cp-1' });

    const page = await service.listMessages(
      { conversationId: CONVERSATION } as never,
      SENDER,
      TENANT,
    );

    expect(page.data[0].attachmentUrl).toBe(
      'https://signed.example/report.pdf?token=short',
    );
    expect(prisma.file_records.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'file-1',
        tenant_id: TENANT,
        category: 'chat_attachment',
        deleted_at: null,
        // feature-09 FR-025 / BP-FILE-ATTACH-001: only the object linked to this message.
        attached_entity_type: 'conversation_message',
        attached_entity_id: 'msg-1',
      },
      select: {
        file_name: true,
        category: true,
        lifecycle_state: true,
        promoted_object_ref: true,
        promoted_digest: true,
        verified_digest: true,
      },
    });
    expect(storage.getSignedDownloadUrl).toHaveBeenCalledTimes(1);
    // Feature 15 FR-007: the promoted immutable version, never the staging path.
    expect(storage.getSignedDownloadUrl).toHaveBeenCalledWith(
      'promoted/t-1/file-1.pdf',
      'report.pdf',
      'chat_attachment',
      PROMOTED_BUCKET,
    );
  });

  it('does not mint a URL for a file that was deleted or belongs to another tenant', async () => {
    const { prisma, storage, service } = buildHarness({ id: 'cp-1' });
    prisma.file_records.findFirst.mockResolvedValue(null);

    const page = await service.listMessages(
      { conversationId: CONVERSATION } as never,
      SENDER,
      TENANT,
    );

    expect(page.data[0].attachmentUrl).toBeNull();
    expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
  });
});
