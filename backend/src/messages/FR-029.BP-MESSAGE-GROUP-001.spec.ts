import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { CommunicationSettingsService } from '../communication/communication-settings.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConversationParticipantsService } from './conversation-participants.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';

interface Row {
  id: string;
  conversation_id: string;
  tenant_id: string;
  user_id: string;
  role: string;
  left_at: Date | null;
}
type Where = Partial<Record<keyof Row, unknown>>;

const row = (user: string, role = 'member', tenant = 't1'): Row => ({
  id: `p-${user}`,
  conversation_id: 'g1',
  tenant_id: tenant,
  user_id: user,
  role,
  left_at: null,
});

const matches = (r: Row, w: Where) =>
  (w.conversation_id === undefined ||
    r.conversation_id === w.conversation_id) &&
  (w.tenant_id === undefined || r.tenant_id === w.tenant_id) &&
  (w.user_id === undefined || r.user_id === w.user_id) &&
  (w.left_at !== null || r.left_at === null);

/** A stateful fake of the participant table that honours the where predicates. */
function build(opts: {
  members: Row[];
  senderRoles: string[];
  blocks?: Array<{ blocker_id: string; blockee_id: string }>;
  relationshipRows?: Array<{ id: string; full_name: string }>;
  /** Holders of the stored group grant (FR-029 rule 1). */
  managers?: string[];
}) {
  const members = opts.members;
  const tx = {
    conversation_messages: {
      create: jest.fn().mockResolvedValue({
        id: 'gm-1',
        conversation_id: 'g1',
        sender_id: 'teacher-a',
        content: 'hello',
        message_type: 'text',
        attachments: {},
        created_at: new Date('2026-11-12T08:00:00Z'),
        users: null,
      }),
    },
    conversations: { update: jest.fn().mockResolvedValue({}) },
    comm_message_suppressions: { createMany: jest.fn() },
  };
  const txParticipants = {
    // A removal (left_at set) changes the rows; a reactivation finds none.
    updateMany: jest.fn(
      async (args: { where: Where; data: { left_at: Date | null } }) =>
        args.data.left_at
          ? prisma.conversation_participants.updateMany({
              where: args.where,
              data: { left_at: args.data.left_at },
            })
          : { count: 0 },
    ),
    createMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const prisma = {
    conversation_participants: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          members.find((m) => matches(m, where)) ?? null,
      ),
      findMany: jest.fn(async ({ where }: { where: Where }) =>
        members.filter((m) => matches(m, where)),
      ),
      updateMany: jest.fn(
        async ({ where, data }: { where: Where; data: { left_at: Date } }) => {
          const hit = members.filter((m) => matches(m, where));
          hit.forEach((m) => (m.left_at = data.left_at));
          return { count: hit.length };
        },
      ),
    },
    conversations: {
      findFirst: jest
        .fn()
        // FR-029 rule 1: the acting manager is the creator, not a role label.
        .mockResolvedValue({ created_by: 'teacher-a', type: 'group' }),
    },
    profiles: {
      findMany: jest.fn(
        async ({
          where,
        }: {
          where: { id: { in: string[] }; tenant_id: string };
        }) =>
          where.tenant_id === 't1'
            ? where.id.in
                .filter((id) => id !== 'foreign-user')
                .map((id) => ({ id, organization_id: 'school-a' }))
            : [],
      ),
      findUnique: jest.fn().mockResolvedValue({ full_name: 'Teacher A' }),
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-a' }),
    },
    user_roles: {
      findMany: jest.fn(async ({ where }: { where: { user_id: unknown } }) =>
        typeof where.user_id === 'string'
          ? opts.senderRoles.map((role) => ({
              role,
              organization_id: 'school-a',
            }))
          : (where.user_id as { in: string[] }).in.map((user_id) => ({
              user_id,
              role: 'parent',
            })),
      ),
    },
    communication_role_permissions: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    comm_user_blocks: { findMany: jest.fn(async () => opts.blocks ?? []) },
    comm_moderation_restrictions: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn(async () => opts.relationshipRows ?? []),
    $transaction: jest.fn(
      async (fn: (t: unknown) => unknown): Promise<unknown> =>
        // The send transaction locks membership and re-reads it, the sender's
        // restriction and blocks, from the same state.
        fn({
          ...tx,
          conversations: { ...tx.conversations, updateMany: jest.fn() },
          audit_logs: { createMany: jest.fn() },
          $queryRaw: jest.fn().mockResolvedValue([]),
          $executeRaw: jest.fn().mockResolvedValue(1),
          realtime_events: {
            deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
          },
          conversation_participants: {
            ...prisma.conversation_participants,
            ...txParticipants,
          },
          comm_user_blocks: prisma.comm_user_blocks,
          comm_moderation_restrictions: prisma.comm_moderation_restrictions,
        }),
    ),
  };
  const notify = jest.fn().mockResolvedValue(undefined);
  const policy = new ConversationSendPolicyService(
    prisma as unknown as PrismaService,
    {
      getSettings: jest.fn().mockResolvedValue({
        parents_can_message_teachers: true,
        parents_can_message_principal: true,
        teachers_can_message_parents: true,
      }),
    } as unknown as CommunicationSettingsService,
    { isGranted: () => Promise.resolve(true) },
  );
  const conversations = new MessagesConversationsService(
    prisma as never,
    {} as never,
  );
  const send = new MessagesSendService(
    prisma as never,
    { sendNotification: notify } as never,
    conversations,
    policy,
  );
  const participants = new ConversationParticipantsService(
    prisma as never,
    conversations,
    policy,
    {
      isGranted: ({ actorId }) =>
        Promise.resolve((opts.managers ?? ['teacher-a']).includes(actorId)),
    },
  );
  return {
    prisma,
    tx,
    txParticipants,
    notify,
    send,
    participants,
    conversations,
    members,
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));
const dto = { conversationId: 'g1', content: 'hello' } as never;
const roster = () => [
  row('teacher-a', 'admin'),
  row('parent-1'),
  row('parent-2'),
  row('parent-3'),
];

describe('BP-MESSAGE-GROUP-001 FR-029 NOT_PROVEN (fixer reported unproven) a group message is sent, read and delivered only against current explicitly managed membership inside the tenant', () => {
  it('BP-MESSAGE-GROUP-001 FR-029 NOT_PROVEN (fixer reported unproven): a participant who left the group cannot send and nothing is stored or notified', async () => {
    const w = build({ members: roster(), senderRoles: ['admin'] });
    w.members[1].left_at = new Date('2026-11-11T00:00:00Z');
    await expect(
      w.send.sendMessage(dto, 'parent-1', 't1'),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(w.prisma.$transaction).not.toHaveBeenCalled();
    expect(w.notify).not.toHaveBeenCalled();
  });

  it('BP-MESSAGE-GROUP-001 FR-029 NOT_PROVEN (fixer reported unproven): a tenant other than the group tenant has no membership so a send is refused', async () => {
    const w = build({ members: roster(), senderRoles: ['admin'] });
    await expect(
      w.send.sendMessage(dto, 'teacher-a', 't2'),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(w.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-MESSAGE-GROUP-001 FR-029 NOT_PROVEN (fixer reported unproven): removal by the admin is a soft leave that immediately ends send and history read for the removed member', async () => {
    const w = build({ members: roster(), senderRoles: ['admin'] });
    await w.conversations.verifyCurrentReader('g1', 'parent-2', 't1');
    await w.participants.removeParticipant('g1', 'parent-2', 'teacher-a', 't1');
    const removed = w.members.find((m) => m.user_id === 'parent-2');
    expect(removed?.left_at).toBeInstanceOf(Date);
    // The removal runs in its own transaction; count the sends' from here.
    expect(w.prisma.$transaction).toHaveBeenCalledTimes(1);
    w.prisma.$transaction.mockClear();
    expect(
      w.prisma.conversation_participants.updateMany.mock.calls[0][0].where,
    ).toEqual({
      conversation_id: 'g1',
      user_id: 'parent-2',
      tenant_id: 't1',
      left_at: null,
    });
    await expect(
      w.conversations.verifyCurrentReader('g1', 'parent-2', 't1'),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    await expect(
      w.send.sendMessage(dto, 'parent-2', 't1'),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    // The one transaction is the removal with its record; nothing is sent.
    expect(w.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(w.tx.conversation_messages.create).not.toHaveBeenCalled();
  });

  it('BP-MESSAGE-GROUP-001 FR-029 NOT_PROVEN (fixer reported unproven): a member removed after acceptance and a blocked member receive no delivery while the rest of the group does', async () => {
    const w = build({
      members: roster(),
      senderRoles: ['admin'],
      blocks: [{ blocker_id: 'parent-3', blockee_id: 'teacher-a' }],
    });
    await w.send.sendMessage(dto, 'teacher-a', 't1');
    expect(
      w.tx.comm_message_suppressions.createMany.mock.calls[0][0].data,
    ).toEqual([
      expect.objectContaining({
        tenant_id: 't1',
        conversation_id: 'g1',
        message_id: 'gm-1',
        recipient_id: 'parent-3',
        reason: 'blocked',
      }),
    ]);
    await flush();
    expect(w.notify.mock.calls.map((c) => c[0].userId).sort()).toEqual([
      'parent-1',
      'parent-2',
    ]);
    // concurrent removal after acceptance and before the effect is dispatched
    w.notify.mockClear();
    w.members.find((m) => m.user_id === 'parent-2')!.left_at = new Date();
    await w.send.notifyConversationParticipants(
      'g1',
      'teacher-a',
      't1',
      'hello',
      new Set(['parent-3']),
    );
    expect(w.notify.mock.calls.map((c) => c[0].userId)).toEqual(['parent-1']);
  });

  it('BP-MESSAGE-GROUP-001 FR-029 NOT_PROVEN (fixer reported unproven): only a conversation admin can change membership and a plain member is refused before any write', async () => {
    const w = build({ members: roster(), senderRoles: ['parent'] });
    await expect(
      w.participants.addParticipants('g1', ['u-9'], 'parent-1', 't1'),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    await expect(
      w.participants.removeParticipant('g1', 'parent-2', 'parent-1', 't1'),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(w.prisma.$transaction).not.toHaveBeenCalled();
    expect(
      w.prisma.conversation_participants.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('BP-MESSAGE-GROUP-001 FR-029 NOT_PROVEN (fixer reported unproven): a caller-supplied member list drops foreign-tenant ids and stamps only the group tenant on the rows it adds', async () => {
    const w = build({ members: roster(), senderRoles: ['admin'] });
    await w.participants.addParticipants(
      'g1',
      ['u-9', 'foreign-user'],
      'teacher-a',
      't1',
    );
    expect(w.prisma.profiles.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
    });
    expect(w.txParticipants.createMany.mock.calls[0][0].data).toEqual([
      {
        tenant_id: 't1',
        conversation_id: 'g1',
        user_id: 'u-9',
        role: 'member',
      },
    ]);
  });

  it('BP-MESSAGE-GROUP-001 FR-029 NOT_PROVEN (fixer reported unproven): a member outside the caller school relationship cannot be added to a group and the membership is unchanged', async () => {
    const w = build({
      members: [row('parent-1', 'admin')],
      senderRoles: ['parent'],
      relationshipRows: [],
      managers: ['parent-1'],
    });
    // The caller manages the group, so the relationship rule is what refuses.
    w.prisma.conversations.findFirst.mockResolvedValue({
      created_by: 'parent-1',
      type: 'group',
    });
    w.prisma.user_roles.findMany.mockImplementation(
      async ({ where }: { where: { user_id: unknown } }) =>
        typeof where.user_id === 'string'
          ? [{ role: 'parent', organization_id: 'school-a' }]
          : [{ user_id: 'u-9', role: 'teacher' }],
    );
    await expect(
      w.participants.addParticipants('g1', ['u-9'], 'parent-1', 't1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(w.prisma.$transaction).not.toHaveBeenCalled();
  });
});
