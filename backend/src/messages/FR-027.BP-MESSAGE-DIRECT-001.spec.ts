import { staffedAt } from '../teacher/teaching-assignee.spec-helper';
import { Prisma } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { CommunicationSettingsService } from '../communication/communication-settings.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';

const stored = {
  id: 'msg-1',
  conversation_id: 'c1',
  sender_id: 'parent-1',
  content: 'hello',
  message_type: 'text',
  attachments: { clientMessageId: 'local-1' },
  created_at: new Date('2026-11-12T08:00:00Z'),
  users: null,
};

interface World {
  senderRows: Array<{ role: string; organization_id: string | null }>;
  recipientRows: Array<{ user_id: string; role: string }>;
  relationshipRows: Array<{
    id: string;
    full_name: string;
    organization_id: string;
  }>;
  blocks: Array<{ blocker_id: string; blockee_id: string }>;
  fileRows: Array<{ id: string; path: string }>;
  /** The sender's membership of the conversation has ended (left_at set). */
  senderLeft?: boolean;
}

function build(world: World) {
  const txCreate = jest.fn().mockResolvedValue({ ...stored, id: 'msg-new' });
  const tx = {
    conversation_messages: { create: txCreate },
    conversations: { update: jest.fn().mockResolvedValue({}) },
    comm_message_suppressions: { createMany: jest.fn() },
  };
  const prisma = {
    user_roles: {
      findMany: jest.fn(async ({ where }: { where: { user_id: unknown } }) =>
        typeof where.user_id === 'string'
          ? world.senderRows
          : world.recipientRows,
      ),
    },
    communication_role_permissions: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    conversation_participants: {
      // Honours the predicate: an ended membership is hidden only by
      // `left_at: null`.
      findFirst: jest.fn(async ({ where }: { where: { left_at?: null } }) =>
        world.senderLeft && where.left_at === null ? null : { id: 'p0' },
      ),
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'p1', user_id: 'teacher-1' }]),
    },
    comm_user_blocks: {
      findMany: jest.fn(async () => world.blocks),
    },
    comm_moderation_restrictions: { findMany: jest.fn().mockResolvedValue([]) },
    // FR-006: a replay is projected for the viewer; no report, so nothing restored.
    comm_message_reports: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
      findMany: jest.fn().mockResolvedValue([{ id: 'teacher-1' }]),
    },
    file_records: {
      findFirst: jest.fn(async () => world.fileRows[0] ?? null),
      findMany: jest.fn(async () => world.fileRows),
    },
    conversation_messages: { findFirst: jest.fn().mockResolvedValue(null) },
    $queryRaw: jest.fn(async () => world.relationshipRows),
    $transaction: jest.fn(
      async (fn: (t: unknown) => unknown): Promise<unknown> =>
        // FR-029: the send transaction locks and re-reads authority.
        fn({
          ...tx,
          $executeRaw: jest.fn().mockResolvedValue(1),
          $queryRaw: jest.fn().mockResolvedValue([]),
          conversation_participants: prisma.conversation_participants,
          comm_user_blocks: prisma.comm_user_blocks,
          comm_moderation_restrictions: prisma.comm_moderation_restrictions,
        }),
    ),
  };
  // The teacher is employed at school-a (Feature 31 FR-001).
  staffedAt(prisma, 'school-a');
  const notify = jest.fn();
  const settings = {
    getSettings: jest.fn().mockResolvedValue({
      parents_can_message_teachers: true,
      parents_can_message_principal: true,
      teachers_can_message_parents: true,
    }),
  };
  const policy = new ConversationSendPolicyService(
    prisma as unknown as PrismaService,
    settings as unknown as CommunicationSettingsService,
    { isGranted: () => Promise.resolve(true) },
  );
  const conversations = new MessagesConversationsService(
    prisma as never,
    {} as never,
  );
  const service = new MessagesSendService(
    prisma as never,
    { sendNotification: notify } as never,
    conversations,
    policy,
  );
  return { prisma, tx, txCreate, notify, service };
}

const dto = (extra: Record<string, unknown> = {}) =>
  ({ conversationId: 'c1', content: 'hello', ...extra }) as never;

describe('BP-MESSAGE-DIRECT-001 FR-027 (two-party audience NOT_PROVEN: a staff sender has no school check, and a send with no remaining counterpart is not refused; disabled in V1 per OWNER-COMMS-001) a replayed or refused direct message stores and delivers nothing new', () => {
  let world: World;
  beforeEach(() => {
    world = {
      senderRows: [{ role: 'parent', organization_id: 'school-a' }],
      recipientRows: [{ user_id: 'teacher-1', role: 'teacher' }],
      relationshipRows: [
        {
          id: 'teacher-1',
          full_name: 'Assigned Teacher',
          organization_id: 'school-a',
        },
      ],
      blocks: [],
      fileRows: [],
    };
  });

  it('BP-MESSAGE-DIRECT-001 FR-027: a parent sending to a teacher with no school relationship is refused before any write, notification or conversation touch', async () => {
    world.relationshipRows = [];
    const { service, prisma, notify } = build(world);
    await expect(
      service.sendMessage(dto(), 'parent-1', 't1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('BP-MESSAGE-DIRECT-001 FR-027: the related teacher is accepted and the relationship query is tenant and school scoped', async () => {
    const { service, txCreate, prisma } = build(world);
    const view = await service.sendMessage(dto(), 'parent-1', 't1');
    expect(view.id).toBe('msg-new');
    expect(txCreate.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      conversation_id: 'c1',
      sender_id: 'parent-1',
    });
    const raw = prisma.$queryRaw.mock.calls[0] as unknown as [
      { values: unknown[] },
    ];
    expect(raw[0].values).toEqual(
      expect.arrayContaining(['t1', 'school-a', 'teacher-1']),
    );
  });

  it('BP-MESSAGE-DIRECT-001 FR-027: a blocked participant is refused with a code that names no party and nothing is written', async () => {
    world.blocks = [{ blocker_id: 'teacher-1', blockee_id: 'parent-1' }];
    const { service, prisma, notify } = build(world);
    const err = await service
      .sendMessage(dto(), 'parent-1', 't1')
      .catch((e: unknown) => e as ForbiddenException);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(JSON.stringify((err as ForbiddenException).getResponse())).toBe(
      JSON.stringify({
        message: 'MESSAGE_RECIPIENT_UNAVAILABLE',
        error: 'Forbidden',
        statusCode: 403,
      }),
    );
    expect(JSON.stringify(err)).not.toContain('teacher-1');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('BP-MESSAGE-DIRECT-001 FR-027: a revoked participant, whose membership of the conversation has ended, is refused before any write or notification', async () => {
    world.senderLeft = true;
    const { service, prisma, notify } = build(world);
    await expect(
      service.sendMessage(dto(), 'parent-1', 't1'),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('BP-MESSAGE-DIRECT-001 FR-027: a duplicate send with the same clientMessageId returns the stored append and writes or notifies nothing', async () => {
    const { service, prisma, notify, txCreate } = build(world);
    prisma.conversation_messages.findFirst.mockResolvedValue(stored);
    const view = await service.sendMessage(
      dto({ clientMessageId: 'local-1' }),
      'parent-1',
      't1',
    );
    expect(view.id).toBe('msg-1');
    expect(
      prisma.conversation_messages.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: 't1', sender_id: 'parent-1' });
    expect(txCreate).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('BP-MESSAGE-DIRECT-001 FR-027: a lost-response concurrent replay losing the unique race resolves to the one persisted row and does not notify again', async () => {
    const { service, prisma, notify, txCreate } = build(world);
    txCreate.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    prisma.conversation_messages.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored);
    const view = await service.sendMessage(
      dto({ clientMessageId: 'local-1' }),
      'parent-1',
      't1',
    );
    expect(view.id).toBe('msg-1');
    expect(txCreate).toHaveBeenCalledTimes(1);
    expect(
      prisma.conversation_messages.findFirst.mock.calls[1][0].where,
    ).toMatchObject({ client_message_id: 'local-1', tenant_id: 't1' });
    expect(notify).not.toHaveBeenCalled();
  });

  it('BP-MESSAGE-DIRECT-001 FR-027: unsafe markup is stripped before the message is stored', async () => {
    const { service, txCreate } = build(world);
    await service.sendMessage(
      dto({
        content: 'hi<script>alert(1)</script><img src=x onerror=alert(2)>',
      }),
      'parent-1',
      't1',
    );
    const stored_content = txCreate.mock.calls[0][0].data.content as string;
    expect(stored_content).not.toMatch(/<script|onerror/i);
    expect(stored_content).toContain('hi');
  });

  it('BP-MESSAGE-DIRECT-001 FR-027: an attachment that is not a confirmed upload is refused with no message stored or delivery claimed', async () => {
    const { service, prisma, notify } = build(world);
    await expect(
      service.sendMessage(
        dto({ attachmentUrl: 'https://evil.example/x.png' }),
        'parent-1',
        't1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('BP-MESSAGE-DIRECT-001 FR-027: an attachment file id with no confirmed file record is refused and nothing is stored', async () => {
    const { service, prisma, notify } = build(world);
    await expect(
      service.sendMessage(
        dto({ attachmentFileId: '0b7a4f8e-2c51-4d0a-9a51-6d1f2f0f0a11' }),
        'parent-1',
        't1',
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
    });
    // The school the file must be in is read from the sender's own tenant.
    expect(prisma.profiles.findFirst.mock.calls[0][0].where).toEqual({
      id: 'parent-1',
      tenant_id: 't1',
    });
    expect(prisma.file_records.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org-1',
      uploaded_by: 'parent-1',
      category: 'chat_attachment',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });
});
