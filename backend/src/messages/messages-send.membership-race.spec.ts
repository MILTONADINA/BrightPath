import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { CommunicationSettingsService } from '../communication/communication-settings.service';
import { COMM_CAPABILITY_GRANTS } from '../communication/outbox/comm-capability-grants';
import { ErrorCode } from '../common/errors/error-codes';
import { FilesStorageService } from '../files/files-storage.service';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConversationParticipantsService } from './conversation-participants.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { ContentType, CreateMessageDto } from './dto/create-message.dto';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';

/**
 * features/feature-31 FR-029 (BP-MESSAGE-GROUP-001): concurrent send and removal
 * are explicit. A removal, restriction or block that lands between the send
 * pre-check and the insert must be honoured by the insert transaction.
 *
 * The double models the two PostgreSQL behaviours the guarantee rests on: a
 * `FOR SHARE` / `FOR UPDATE` statement holds its rows until the transaction
 * ends, and an UPDATE of a held row waits. Writes made inside the transaction
 * are visible only if it commits.
 */

interface Participant {
  id: string;
  conversation_id: string;
  tenant_id: string;
  user_id: string;
  role: string;
  left_at: Date | null;
}
interface ParticipantWhere {
  conversation_id?: string;
  tenant_id?: string;
  user_id?: string;
  left_at?: null;
  id?: { gt: string };
}
interface Message {
  id: string;
  conversation_id: string;
  tenant_id: string;
  sender_id: string;
  content: string;
  message_type: string;
  reply_to_id: string | null;
  attachments: Prisma.InputJsonValue;
  client_message_id: string | null;
  created_at: Date;
  updated_at: Date;
  users: null;
}
interface MessageWhere {
  conversation_id: string;
  tenant_id?: string;
  sender_id: string;
  client_message_id?: string;
  attachments?: { path: string[]; equals: string };
}
interface Block {
  blocker_id: string;
  blockee_id: string;
}
type Side = string | { in: string[] } | undefined;
interface BlockWhere {
  OR: Array<{ blocker_id: Side; blockee_id: Side }>;
}

const sideMatches = (id: string, side: Side) =>
  side === undefined ||
  (typeof side === 'string' ? id === side : side.in.includes(id));

const CONVERSATION = 'g1';
const TENANT = 't1';

const member = (userId: string, role = 'member'): Participant => ({
  id: `p-${userId}`,
  conversation_id: CONVERSATION,
  tenant_id: TENANT,
  user_id: userId,
  role,
  left_at: null,
});

const matches = (row: Participant, where: ParticipantWhere) =>
  (where.conversation_id === undefined ||
    row.conversation_id === where.conversation_id) &&
  (where.tenant_id === undefined || row.tenant_id === where.tenant_id) &&
  (where.user_id === undefined || row.user_id === where.user_id) &&
  (where.left_at === undefined || row.left_at === null) &&
  (where.id === undefined || row.id > where.id.gt);

const settle = async () => {
  for (let i = 0; i < 20; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
};

async function buildWorld(initialBlocks: Block[] = []) {
  const participants = [
    member('teacher-a', 'admin'),
    member('parent-1'),
    member('parent-2'),
    member('parent-3'),
  ];
  const messages: Message[] = [];
  const suppressions: string[] = [];
  const links: string[] = [];
  const blocks: Block[] = [...initialBlocks];
  const restricted: string[] = [];
  const log: string[] = [];
  const held = new Map<string, number>();
  const waiting: Array<() => void> = [];
  let step = 0;
  let inject: { at: number; run: () => Promise<void> } | null = null;
  let inserted: () => void = () => undefined;

  /** One transaction statement; an injected concurrent act runs before it. */
  const statement = async () => {
    const current = step;
    step += 1;
    if (inject?.at === current) await inject.run();
  };

  const findParticipant = async ({ where }: { where: ParticipantWhere }) =>
    participants.find((row) => matches(row, where)) ?? null;
  const findParticipants = async ({ where }: { where: ParticipantWhere }) =>
    participants.filter((row) => matches(row, where));
  const findBlocks = async ({ where }: { where: BlockWhere }) =>
    blocks.filter((block) =>
      where.OR.some(
        (pair) =>
          sideMatches(block.blocker_id, pair.blocker_id) &&
          sideMatches(block.blockee_id, pair.blockee_id),
      ),
    );
  const findRestrictions = async ({
    where,
  }: {
    where: { subject_id?: string };
  }) =>
    where.subject_id && restricted.includes(where.subject_id)
      ? [{ report_id: 'r1', step_id: 's1', message_id: 'm0' }]
      : [];
  const findStored = async ({ where }: { where: MessageWhere }) =>
    messages.find(
      (row) =>
        row.conversation_id === where.conversation_id &&
        row.sender_id === where.sender_id &&
        (where.tenant_id === undefined || row.tenant_id === where.tenant_id) &&
        (where.client_message_id === undefined ||
          row.client_message_id === where.client_message_id) &&
        (where.attachments === undefined ||
          row.client_message_id === where.attachments.equals),
    ) ?? null;

  const transaction = async (fn: (tx: unknown) => Promise<unknown>) => {
    const staged: Array<() => void> = [];
    const locked: string[] = [];
    const tx = {
      $queryRaw: async (query: Prisma.Sql) => {
        await statement();
        if (!/FOR (SHARE|UPDATE)/.test(query.sql)) return [];
        const rows = participants.filter(
          (row) =>
            row.left_at === null &&
            query.values.includes(row.conversation_id) &&
            query.values.includes(row.tenant_id),
        );
        for (const row of rows) {
          held.set(row.id, (held.get(row.id) ?? 0) + 1);
          locked.push(row.id);
        }
        return [{ count: rows.length }];
      },
      conversation_participants: {
        findFirst: async (args: { where: ParticipantWhere }) => {
          await statement();
          return findParticipant(args);
        },
        findMany: async (args: { where: ParticipantWhere }) => {
          await statement();
          return findParticipants(args);
        },
      },
      comm_user_blocks: {
        findMany: async (args: { where: BlockWhere }) => {
          await statement();
          return findBlocks(args);
        },
      },
      comm_moderation_restrictions: {
        findMany: async (args: { where: { subject_id?: string } }) => {
          await statement();
          return findRestrictions(args);
        },
      },
      comm_moderation_steps: { findMany: async () => [] },
      conversation_messages: {
        create: async ({
          data,
        }: {
          data: Omit<Message, 'id' | 'created_at' | 'updated_at' | 'users'>;
        }) => {
          await statement();
          const duplicate = messages.some(
            (row) =>
              data.client_message_id !== null &&
              row.conversation_id === data.conversation_id &&
              row.sender_id === data.sender_id &&
              row.client_message_id === data.client_message_id,
          );
          if (duplicate) {
            throw new Prisma.PrismaClientKnownRequestError('unique', {
              code: 'P2002',
              clientVersion: 'test',
            });
          }
          const row: Message = {
            ...data,
            id: `m${messages.length + 1}`,
            created_at: new Date('2026-12-22T08:00:00Z'),
            updated_at: new Date('2026-12-22T08:00:00Z'),
            users: null,
          };
          staged.push(() => messages.push(row));
          inserted();
          return row;
        },
      },
      conversations: {
        update: async () => {
          await statement();
          return {};
        },
      },
      file_records: {
        updateMany: async ({ where }: { where: { id: { in: string[] } } }) => {
          await statement();
          staged.push(() => links.push(...where.id.in));
          return { count: where.id.in.length };
        },
      },
      comm_message_suppressions: {
        createMany: async ({
          data,
        }: {
          data: Array<{ recipient_id: string }>;
        }) => {
          await statement();
          staged.push(() =>
            suppressions.push(...data.map((row) => row.recipient_id)),
          );
          return { count: data.length };
        },
      },
    };
    try {
      await statement();
      const result = await fn(tx);
      await statement();
      staged.forEach((apply) => apply());
      log.push('send-committed');
      return result;
    } finally {
      for (const id of locked) held.set(id, (held.get(id) ?? 1) - 1);
      waiting.splice(0).forEach((wake) => wake());
    }
  };

  const prisma = {
    $transaction: jest.fn(transaction),
    conversation_participants: {
      findFirst: findParticipant,
      findMany: findParticipants,
      updateMany: async ({
        where,
        data,
      }: {
        where: ParticipantWhere;
        data: { left_at: Date };
      }) => {
        const locked = () =>
          participants.some(
            (row) => matches(row, where) && (held.get(row.id) ?? 0) > 0,
          );
        while (locked()) {
          await new Promise<void>((resolve) => waiting.push(resolve));
        }
        const hit = participants.filter((row) => matches(row, where));
        hit.forEach((row) => (row.left_at = data.left_at));
        if (hit.length) log.push('removal-committed');
        return { count: hit.length };
      },
    },
    conversation_messages: { findFirst: findStored },
    conversations: { findFirst: async () => ({ created_by: 'creator' }) },
    profiles: {
      findFirst: async () => ({ organization_id: 'school-a' }),
      findUnique: async () => ({ full_name: 'Sender' }),
    },
    file_records: {
      findMany: async () => [{ id: 'file-1' }],
      findFirst: async () => ({
        file_name: 'note.pdf',
        category: 'chat_attachment',
        lifecycle_state: 'USABLE',
        promoted_object_ref: 'promoted/t1/file-1',
        promoted_digest: 'd1',
        verified_digest: 'd1',
      }),
    },
    user_roles: {
      findMany: async ({ where }: { where: { user_id: unknown } }) =>
        typeof where.user_id === 'string'
          ? [{ role: 'admin', organization_id: 'school-a' }]
          : participants.map((row) => ({
              user_id: row.user_id,
              role: 'parent',
            })),
    },
    communication_role_permissions: { findMany: async () => [] },
    comm_user_blocks: { findMany: findBlocks },
    comm_moderation_restrictions: { findMany: findRestrictions },
    comm_moderation_steps: { findMany: async () => [] },
  };
  const notify = jest.fn().mockResolvedValue(undefined);
  const sign = jest.fn().mockResolvedValue('https://storage/signed');
  const module = await Test.createTestingModule({
    providers: [
      MessagesSendService,
      MessagesConversationsService,
      ConversationParticipantsService,
      ConversationSendPolicyService,
      { provide: PrismaService, useValue: prisma },
      { provide: NotificationService, useValue: { sendNotification: notify } },
      {
        provide: FilesStorageService,
        useValue: { getSignedDownloadUrl: sign },
      },
      {
        provide: CommunicationSettingsService,
        useValue: { getSettings: jest.fn() },
      },
      {
        provide: COMM_CAPABILITY_GRANTS,
        useValue: { isGranted: () => Promise.resolve(true) },
      },
    ],
  }).compile();
  const send = module.get(MessagesSendService);
  const removals = module.get(ConversationParticipantsService);

  return {
    prisma,
    participants,
    messages,
    suppressions,
    links,
    blocks,
    restricted,
    log,
    notify,
    sign,
    send,
    steps: () => step,
    /** Runs `run` once the message row has been inserted, before commit. */
    onInserted: (run: () => void) => {
      inserted = run;
    },
    /** The admin removes a member; it commits at once unless its row is held. */
    remove: (userId: string) =>
      removals.removeParticipant(CONVERSATION, userId, 'teacher-a', TENANT),
    /** Runs `run` before the n-th transaction statement (0 = before any). */
    during: (at: number, run: () => void | Promise<void>) => {
      inject = { at, run: async () => run() };
    },
    pushed: async () => {
      await settle();
      return notify.mock.calls.map(([args]) => args.userId).sort();
    },
  };
}

type World = Awaited<ReturnType<typeof buildWorld>>;

const dto = (over: Partial<CreateMessageDto> = {}): CreateMessageDto => ({
  conversationId: CONVERSATION,
  content: 'hello',
  contentType: ContentType.TEXT,
  clientMessageId: 'intent-1',
  ...over,
});

const expectNothingStored = async (w: World) => {
  expect(w.messages).toEqual([]);
  expect(w.links).toEqual([]);
  expect(w.suppressions).toEqual([]);
  expect(await w.pushed()).toEqual([]);
};

describe('FR-029 group send authority is re-decided inside the insert transaction', () => {
  it('AC1: a sender removed after the pre-check and before the insert is refused and nothing is stored', async () => {
    const w = await buildWorld([
      { blocker_id: 'parent-3', blockee_id: 'parent-1' },
    ]);
    w.during(0, () => w.remove('parent-1').then(() => undefined));

    await expect(
      w.send.sendMessage(
        dto({ attachmentFileId: 'file-1' }),
        'parent-1',
        TENANT,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });

    await expectNothingStored(w);
  });

  it('AC2: a recipient removed in the window gets no delivery row and no push, the others do', async () => {
    const w = await buildWorld([
      { blocker_id: 'parent-3', blockee_id: 'teacher-a' },
    ]);
    w.during(0, async () => {
      await w.remove('parent-2');
      await w.remove('parent-3');
    });

    await w.send.sendMessage(dto(), 'teacher-a', TENANT);

    expect(w.messages).toHaveLength(1);
    expect(w.suppressions).toEqual([]);
    expect(await w.pushed()).toEqual(['parent-1']);
  });

  it('AC2: when the last deliverable recipient leaves in the window the send is refused and nothing is stored', async () => {
    const w = await buildWorld([
      { blocker_id: 'parent-1', blockee_id: 'teacher-a' },
    ]);
    w.during(0, async () => {
      await w.remove('parent-2');
      await w.remove('parent-3');
    });

    await expect(
      w.send.sendMessage(dto(), 'teacher-a', TENANT),
    ).rejects.toThrow('MESSAGE_RECIPIENT_UNAVAILABLE');

    await expectNothingStored(w);
  });

  it('AC3: a send restriction published in the window refuses the send', async () => {
    const w = await buildWorld();
    w.during(0, () => {
      w.restricted.push('teacher-a');
    });

    await expect(
      w.send.sendMessage(dto(), 'teacher-a', TENANT),
    ).rejects.toMatchObject({
      code: ErrorCode.COMMUNICATION_MODERATION_SEND_RESTRICTED,
    });

    await expectNothingStored(w);
  });

  it('AC3: a block published in the window suppresses that recipient only', async () => {
    const w = await buildWorld();
    w.during(0, () => {
      w.blocks.push({ blocker_id: 'parent-2', blockee_id: 'teacher-a' });
    });

    await w.send.sendMessage(dto(), 'teacher-a', TENANT);

    expect(w.suppressions).toEqual(['parent-2']);
    expect(await w.pushed()).toEqual(['parent-1', 'parent-3']);
  });

  it('AC3: a restriction published while the insert is running still refuses the send', async () => {
    const w = await buildWorld();
    w.onInserted(() => w.restricted.push('teacher-a'));

    await expect(
      w.send.sendMessage(dto(), 'teacher-a', TENANT),
    ).rejects.toMatchObject({
      code: ErrorCode.COMMUNICATION_MODERATION_SEND_RESTRICTED,
    });

    await expectNothingStored(w);
  });

  it('AC4: a removal arriving at any point of the send ends in one of the two orders, never a mix', async () => {
    const probe = await buildWorld();
    await probe.send.sendMessage(dto(), 'parent-1', TENANT);
    const outcomes = new Set<string>();

    for (let at = 0; at < probe.steps(); at += 1) {
      const w = await buildWorld();
      let removal: Promise<unknown> = Promise.resolve();
      // Not awaited to completion: a removal that meets a held row has to wait.
      w.during(at, async () => {
        removal = w.remove('parent-1');
        await settle();
      });

      const [sent] = await Promise.allSettled([
        w.send.sendMessage(dto(), 'parent-1', TENANT),
      ]);
      await removal;

      const order = `${w.log.join(' then ')} (messages ${w.messages.length})`;
      expect({ at, order }).toEqual({
        at,
        order:
          sent.status === 'rejected'
            ? 'removal-committed (messages 0)'
            : 'send-committed then removal-committed (messages 1)',
      });
      outcomes.add(sent.status);
    }

    expect([...outcomes].sort()).toEqual(['fulfilled', 'rejected']);
  });

  it('AC5: an idempotent replay still returns the stored message after the sender left', async () => {
    const w = await buildWorld();
    const first = await w.send.sendMessage(dto(), 'parent-1', TENANT);
    await w.remove('parent-1');

    const replay = await w.send.sendMessage(dto(), 'parent-1', TENANT);

    expect(replay.id).toBe(first.id);
    expect(w.messages).toHaveLength(1);
  });

  it('AC5: a departed sender replay mints no attachment download capability', async () => {
    const w = await buildWorld();
    const withFile = dto({ attachmentFileId: 'file-1' });
    await w.send.sendMessage(withFile, 'parent-1', TENANT);
    const whileMember = await w.send.sendMessage(withFile, 'parent-1', TENANT);
    expect(whileMember.attachmentUrl).toBe('https://storage/signed');
    await w.remove('parent-1');
    w.sign.mockClear();

    const replay = await w.send.sendMessage(withFile, 'parent-1', TENANT);

    expect(replay.clientMessageId).toBe('intent-1');
    expect(replay.attachmentUrl).toBeNull();
    expect(w.sign).not.toHaveBeenCalled();
  });

  it('AC5: a replay that loses the insert race after the sender left returns the stored message', async () => {
    const w = await buildWorld();
    w.during(0, async () => {
      w.messages.push({
        id: 'm-winner',
        conversation_id: CONVERSATION,
        tenant_id: TENANT,
        sender_id: 'parent-1',
        content: 'hello',
        message_type: 'text',
        reply_to_id: null,
        attachments: { clientMessageId: 'intent-1' },
        client_message_id: 'intent-1',
        created_at: new Date('2026-12-22T08:00:00Z'),
        updated_at: new Date('2026-12-22T08:00:00Z'),
        users: null,
      });
      await w.remove('parent-1');
    });

    const replay = await w.send.sendMessage(dto(), 'parent-1', TENANT);

    expect(replay.id).toBe('m-winner');
    expect(w.messages).toHaveLength(1);
  });

  it('AC5: another tenant cannot replay into this conversation', async () => {
    const w = await buildWorld();
    await w.send.sendMessage(dto(), 'parent-1', TENANT);

    await expect(
      w.send.sendMessage(dto(), 'parent-1', 't2'),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  });
});
