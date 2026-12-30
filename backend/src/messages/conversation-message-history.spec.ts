import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ConversationsCrudService } from './conversations-crud.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { ConversationMessageVersionsService } from './conversation-message-versions.service';
import { ConversationMessageVersionsController } from './conversation-message-versions.controller';
import { sanitizeMessageForHistory } from './conversation-message-sanitizer.helper';

/**
 * features/feature-09-communication-moderation.md FR-006
 * (BP-COMMS-MESSAGE-LIFECYCLE-001). Each test drives the real CRUD service or
 * the versions route with a mocked Prisma client, whose transaction runs on the
 * same mock so the in-transaction writes are observable.
 */

type Row = Record<string, unknown>;

function buildPrisma() {
  const versions: Row[] = [];
  const messages: Row[] = [];
  const prisma = {
    versions,
    messages,
    $transaction: jest.fn(),
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'm-1' }]),
    conversation_messages: {
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn(async (args: { data: Row }) => ({
        id: 'm-1',
        ...args.data,
      })),
    },
    conversation_message_versions: {
      findFirst: jest.fn(async (args: { orderBy?: unknown }) => {
        const latest = [...versions].sort(
          (a, b) => (b.version_no as number) - (a.version_no as number),
        )[0];
        return args.orderBy && latest
          ? { version_no: latest.version_no }
          : null;
      }),
      create: jest.fn(async (args: { data: Row }) => {
        const row = { id: `v-${versions.length + 1}`, ...args.data };
        versions.push(row);
        return row;
      }),
      findMany: jest.fn(async (args: { where: Row; take: number }) =>
        versions
          .filter((v) => {
            const where = args.where;
            const lt = (where.version_no as { lt?: number } | undefined)?.lt;
            return (
              v.tenant_id === where.tenant_id &&
              v.message_id === where.message_id &&
              (lt === undefined || (v.version_no as number) < lt)
            );
          })
          .sort((a, b) => (b.version_no as number) - (a.version_no as number))
          .slice(0, args.take)
          .map((v) => ({ ...v, created_at: new Date('2026-11-10T12:00:00Z') })),
      ),
    },
    profiles: { findMany: jest.fn().mockResolvedValue([]) },
    // FR-006: nothing is restricted or restored here.
    comm_moderation_restrictions: { findMany: jest.fn().mockResolvedValue([]) },
    comm_message_reports: { findMany: jest.fn().mockResolvedValue([]) },
  };
  prisma.$transaction.mockImplementation(async (cb: (tx: unknown) => unknown) =>
    cb(prisma),
  );
  return prisma;
}

describe('FR-006 BP-COMMS-MESSAGE-LIFECYCLE-AC-001 retained message history', () => {
  let prisma: ReturnType<typeof buildPrisma>;
  let crud: ConversationsCrudService;
  let versionsService: ConversationMessageVersionsService;
  let controller: ConversationMessageVersionsController;

  beforeEach(async () => {
    prisma = buildPrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsCrudService,
        ConversationMessageVersionsService,
        ConversationMessageVersionsController,
        { provide: PrismaService, useValue: prisma },
        {
          provide: MessagesConversationsService,
          useValue: {
            verifyParticipant: jest.fn(),
            toMessageResponse: jest.fn((m: { id: string }) => ({ id: m.id })),
          },
        },
        { provide: MessagesSendService, useValue: { sendMessage: jest.fn() } },
        {
          provide: ConversationSendPolicyService,
          useValue: { assertCanStartConversation: jest.fn() },
        },
      ],
    }).compile();
    crud = module.get(ConversationsCrudService);
    versionsService = module.get(ConversationMessageVersionsService);
    controller = module.get(ConversationMessageVersionsController);
    prisma.messages.push({
      id: 'm-1',
      tenant_id: 't-1',
      sender_id: 'u-1',
      content: 'Hello <script>steal()</script> there',
      attachments: {},
      is_deleted: false,
    });
    prisma.conversation_messages.findFirst.mockImplementation(
      async (args: { where: Row; select?: unknown }) => {
        const row = prisma.messages.find(
          (m) =>
            m.id === args.where.id &&
            m.tenant_id === args.where.tenant_id &&
            (args.where.is_deleted === undefined ||
              m.is_deleted === args.where.is_deleted),
        );
        if (!row) return null;
        return args.select ? { ...row } : row;
      },
    );
  });

  it('retains the superseded content as a sanitized version when the sender edits', async () => {
    await crud.editMessage('m-1', { content: 'Edited text' }, 'u-1', 't-1');

    expect(prisma.$queryRaw).toHaveBeenCalled();
    expect(prisma.versions).toHaveLength(1);
    expect(prisma.versions[0]).toMatchObject({
      tenant_id: 't-1',
      message_id: 'm-1',
      version_no: 1,
      kind: 'edited',
      content_sanitized: 'Hello  there',
      sanitizer_version: 3,
      actor_id: 'u-1',
    });
    expect(JSON.stringify(prisma.versions[0])).not.toContain('<script>');
    expect(prisma.messages[0].content).toBe(
      'Hello <script>steal()</script> there',
    );
    expect(prisma.conversation_messages.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'm-1', tenant_id: 't-1' },
        data: expect.objectContaining({
          content: 'Edited text',
          is_edited: true,
        }),
      }),
    );
  });

  it('keeps every edit and the retraction as an ordered, append-only history', async () => {
    await crud.editMessage('m-1', { content: 'second' }, 'u-1', 't-1');
    prisma.messages[0].content = 'second';
    await crud.editMessage('m-1', { content: 'third' }, 'u-1', 't-1');
    prisma.messages[0].content = 'third';
    await crud.deleteMessage('m-1', 'u-1', 't-1');

    expect(prisma.versions.map((v) => [v.version_no, v.kind])).toEqual([
      [1, 'edited'],
      [2, 'edited'],
      [3, 'retracted'],
    ]);
    expect(prisma.versions[2].content_sanitized).toBe('third');
    expect(prisma.conversation_messages.update).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ is_deleted: true }),
      }),
    );
  });

  it('lets the sender read the sanitized history after retraction, newest first, paginated', async () => {
    await crud.editMessage('m-1', { content: 'second' }, 'u-1', 't-1');
    prisma.messages[0].content = 'second';
    await crud.deleteMessage('m-1', 'u-1', 't-1');
    prisma.messages[0].is_deleted = true;

    const page = await versionsService.listVersions('m-1', 'u-1', 't-1', {
      limit: 1,
    });
    expect(page.items.map((v) => v.version_no)).toEqual([2]);
    expect(page.next_before_version).toBe(2);

    const next = await versionsService.listVersions('m-1', 'u-1', 't-1', {
      limit: 1,
      before_version: 2,
    });
    expect(next.items.map((v) => [v.version_no, v.kind])).toEqual([
      [1, 'edited'],
    ]);
    expect(next.next_before_version).toBeNull();
  });

  it('serves history through the route only to the sender', async () => {
    await crud.editMessage('m-1', { content: 'second' }, 'u-1', 't-1');
    const res = await controller.listVersions('m-1', {}, {
      user: { sub: 'u-1', tenant_id: 't-1' },
    } as never);
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).not.toHaveProperty('tenant_id');

    const denied = await controller
      .listVersions('m-1', {}, {
        user: { sub: 'u-2', tenant_id: 't-1' },
      } as never)
      .catch((e: unknown) => e);
    expect(denied).toBeInstanceOf(DomainException);
    expect((denied as DomainException).code).toBe(
      ErrorCode.OPERATION_NOT_PERMITTED,
    );
    expect(JSON.stringify(denied)).not.toContain('Hello');
  });

  it('does not reveal another tenant message history', async () => {
    const thrown = await versionsService
      .listVersions('m-1', 'u-1', 't-other', {})
      .catch((e: unknown) => e);
    expect((thrown as DomainException).code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      prisma.conversation_message_versions.findMany,
    ).not.toHaveBeenCalled();
    expect(prisma.conversation_messages.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't-other' }),
      }),
    );
  });

  it('strips active markup, schemes, bidi overrides and nested fragments', () => {
    expect(sanitizeMessageForHistory('a<script>x()</script>b')).toBe('ab');
    expect(
      sanitizeMessageForHistory('<scr<script>x</script>ipt>alert(1)'),
    ).toBe(''); // reassembled into an open script element: dropped, fail closed
    expect(sanitizeMessageForHistory('[link](javascript:alert(1))')).toBe(
      '[link](alert(1))',
    );
    expect(sanitizeMessageForHistory('pay\u202Eexe.txt\u0007')).toBe(
      'payexe.txt',
    );
    expect(sanitizeMessageForHistory('x'.repeat(12000))).toHaveLength(10000);
  });
});
