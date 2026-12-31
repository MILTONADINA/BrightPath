import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { CommunicationSettingsService } from '../communication/communication-settings.service';
import { COMM_CAPABILITY_GRANTS } from '../communication/outbox/comm-capability-grants';
import { ErrorCode } from '../common/errors/error-codes';
import { FilesStorageService } from '../files/files-storage.service';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConversationParticipantsService } from './conversation-participants.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { advanceConversationReadWatermark } from './conversation-write-concurrency.helper';
import { ContentType, CreateMessageDto } from './dto/create-message.dto';
import { MessagesConversationsService } from './messages-conversations.service';
import { RealTimeMessagesController } from './messages.controller';
import { MessagesService } from './messages.service';
import { MessagesMarkReadService } from './messages-mark-read.service';
import { MessagesReadService } from './messages-read.service';
import { MessagesSendService } from './messages-send.service';

/**
 * features/feature-31 FR-029 (BP-MESSAGE-GROUP-001): concurrent send and removal
 * are explicit. A removal, restriction or block that lands between the send
 * pre-check and the insert must be honoured by the insert transaction.
 *
 * The double models the PostgreSQL behaviours the guarantee rests on:
 * - a `FOR SHARE` / `FOR UPDATE` statement holds its rows until the transaction
 *   ends, later share lockers are admitted, and an UPDATE of a held row waits;
 * - a transaction advisory lock is queued: a new shared request waits behind a
 *   waiting exclusive one;
 * - the message insert trigger writes one realtime event per active member;
 * - the uncovered-member statement applies only the predicates its SQL states;
 * - writes made inside a send transaction are visible only if it commits.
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
  is_deleted?: boolean;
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
  tenant_id?: string;
}
type Side = string | { in: string[] } | undefined;
interface BlockWhere {
  tenant_id?: string;
  OR: Array<{ blocker_id: Side; blockee_id: Side }>;
}
interface RealtimeEvent {
  tenant_id: string;
  user_id: string;
  event_type: string;
  entity_type: string;
  entity_id: string;
}
interface EventWhere {
  tenant_id?: string;
  user_id?: { in: string[] };
  event_type?: string;
  entity_type?: string;
  entity_id?: string;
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

/** PostgreSQL's queued lock: nobody is admitted ahead of an earlier waiter. */
function advisoryLocks() {
  interface Lock {
    shared: number;
    exclusive: boolean;
    queue: Array<{ exclusive: boolean; grant: () => void }>;
  }
  const locks = new Map<string, Lock>();
  const compatible = (lock: Lock, exclusive: boolean) =>
    !lock.exclusive && (!exclusive || lock.shared === 0);
  const take = (lock: Lock, exclusive: boolean) => {
    if (exclusive) lock.exclusive = true;
    else lock.shared += 1;
  };

  return async (key: string, exclusive: boolean): Promise<() => void> => {
    const lock = locks.get(key) ?? {
      shared: 0,
      exclusive: false,
      queue: [],
    };
    locks.set(key, lock);
    if (lock.queue.length === 0 && compatible(lock, exclusive)) {
      take(lock, exclusive);
    } else {
      await new Promise<void>((grant) => lock.queue.push({ exclusive, grant }));
    }
    return () => {
      if (exclusive) lock.exclusive = false;
      else lock.shared -= 1;
      let next = lock.queue[0];
      while (next && compatible(lock, next.exclusive)) {
        lock.queue.shift();
        take(lock, next.exclusive);
        next.grant();
        next = lock.queue[0];
      }
    };
  };
}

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
  const moderated: string[] = [];
  const events: RealtimeEvent[] = [];
  const audienceReads: ParticipantWhere[] = [];
  const eventDeletes: EventWhere[] = [];
  const advisory = advisoryLocks();
  let stall: Promise<void> | null = null;
  let extraAudience = 0;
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

  /** rate_limit: one daily-slot upsert, refused past the limit it names. */
  let dailySlots = 0;
  const isSlotClaim = (query: Prisma.Sql) =>
    query.sql.includes('INSERT INTO public.rate_limit');
  const claimSlot = (query: Prisma.Sql, write: (apply: () => void) => void) => {
    if (dailySlots >= Number(query.values[query.values.length - 1])) return [];
    write(() => (dailySlots += 1));
    return [{ count: dailySlots + 1 }];
  };

  const findParticipant = async ({ where }: { where: ParticipantWhere }) =>
    participants.find((row) => matches(row, where)) ?? null;
  const findParticipants = async ({ where }: { where: ParticipantWhere }) =>
    participants.filter((row) => matches(row, where));
  const findBlocks = async ({ where }: { where: BlockWhere }) =>
    blocks.filter(
      (block) =>
        (where.tenant_id === undefined ||
          (block.tenant_id ?? TENANT) === where.tenant_id) &&
        where.OR.some(
          (pair) =>
            sideMatches(block.blocker_id, pair.blocker_id) &&
            sideMatches(block.blockee_id, pair.blockee_id),
        ),
    );
  const findRestrictions = async ({
    where,
  }: {
    where: { subject_id?: string; message_id?: { in: string[] } };
  }) => {
    if (where.message_id) {
      return where.message_id.in
        .filter((id) => moderated.includes(id))
        .map((id) => ({ report_id: 'r2', step_id: 's2', message_id: id }));
    }
    return where.subject_id && restricted.includes(where.subject_id)
      ? [{ report_id: 'r1', step_id: 's1', message_id: 'm0' }]
      : [];
  };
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

  const findUncovered = ({ sql, values }: Prisma.Sql) => {
    const covered = values.find((value) => Array.isArray(value)) ?? [];
    return participants
      .filter(
        (row) =>
          (!/conversation_id = /.test(sql) ||
            values.includes(row.conversation_id)) &&
          (!/tenant_id = /.test(sql) || values.includes(row.tenant_id)) &&
          (!/left_at IS NULL/.test(sql) || row.left_at === null) &&
          !covered.includes(row.user_id),
      )
      .slice(0, 1);
  };

  const updateParticipants = async ({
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
  };

  const transaction = async (fn: (tx: unknown) => Promise<unknown>) => {
    const staged: Array<() => void> = [];
    const locked: string[] = [];
    const releases: Array<() => void> = [];
    const hints: RealtimeEvent[] = [];
    let isSend = false;
    const tx = {
      $executeRaw: async (query: Prisma.Sql) => {
        const exclusive = /pg_advisory_xact_lock\(/.test(query.sql);
        if (!exclusive) await statement();
        if (/pg_advisory_xact_lock(_shared)?\(/.test(query.sql)) {
          releases.push(
            await advisory(JSON.stringify(query.values), exclusive),
          );
        }
        return 1;
      },
      $queryRaw: async (query: Prisma.Sql) => {
        await statement();
        if (isSlotClaim(query)) {
          return claimSlot(query, (apply) => staged.push(apply));
        }
        if (/user_id <> ALL/.test(query.sql)) return findUncovered(query);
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
          audienceReads.push(args.where);
          const rows = await findParticipants(args);
          return rows.concat(
            Array.from({ length: extraAudience }, (_, i) =>
              member(`bulk-${i}`),
            ),
          );
        },
        updateMany: updateParticipants,
      },
      realtime_events: {
        deleteMany: async ({ where }: { where: EventWhere }) => {
          await statement();
          eventDeletes.push(where);
          const hit = hints.filter(
            (row) =>
              (where.tenant_id === undefined ||
                row.tenant_id === where.tenant_id) &&
              (where.user_id === undefined ||
                where.user_id.in.includes(row.user_id)) &&
              (where.event_type === undefined ||
                row.event_type === where.event_type) &&
              (where.entity_type === undefined ||
                row.entity_type === where.entity_type) &&
              (where.entity_id === undefined ||
                row.entity_id === where.entity_id),
          );
          hit.forEach((row) => hints.splice(hints.indexOf(row), 1));
          return { count: hit.length };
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
          isSend = true;
          staged.push(() => messages.push(row));
          participants
            .filter(
              (p) =>
                p.conversation_id === row.conversation_id &&
                p.tenant_id === row.tenant_id &&
                p.left_at === null,
            )
            .forEach((p) =>
              hints.push({
                tenant_id: row.tenant_id,
                user_id: p.user_id,
                event_type: 'new_message',
                entity_type: 'conversation_message',
                entity_id: row.id,
              }),
            );
          inserted();
          return row;
        },
      },
      conversations: {
        update: async () => {
          await statement();
          const gate = stall;
          stall = null;
          if (gate) await gate;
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
      const result = await fn(tx);
      if (isSend) {
        await statement();
        staged.forEach((apply) => apply());
        events.push(...hints);
        log.push('send-committed');
      }
      return result;
    } finally {
      for (const id of locked) held.set(id, (held.get(id) ?? 1) - 1);
      waiting.splice(0).forEach((wake) => wake());
      releases.forEach((release) => release());
    }
  };

  const prisma = {
    $transaction: jest.fn(transaction),
    /** Outside a transaction the slot claim commits at once. */
    $queryRaw: jest.fn(async (query: Prisma.Sql) =>
      isSlotClaim(query) ? claimSlot(query, (apply) => apply()) : [],
    ),
    /** The mark-read statement: it waits while the member's row is held. */
    $executeRaw: jest.fn(async (query: Prisma.Sql) => {
      const row = () =>
        participants.find(
          (p) =>
            query.values.includes(p.conversation_id) &&
            query.values.includes(p.user_id) &&
            query.values.includes(p.tenant_id),
        );
      while ((held.get(row()?.id ?? '') ?? 0) > 0) {
        await new Promise<void>((resolve) => waiting.push(resolve));
      }
      return row() ? 1 : 0;
    }),
    conversation_participants: {
      findFirst: findParticipant,
      findMany: findParticipants,
      updateMany: updateParticipants,
    },
    comm_message_reports: { findMany: async () => [] },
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
    /** The same double, typed as the service the module hands out. */
    db: module.get(PrismaService),
    participants,
    messages,
    suppressions,
    links,
    blocks,
    restricted,
    moderated,
    events,
    audienceReads,
    eventDeletes,
    log,
    notify,
    sign,
    send,
    removals,
    steps: () => step,
    dailySlots: () => dailySlots,
    /** Keeps the next send's transaction open until the returned call. */
    holdNextSend: () => {
      let release: () => void = () => undefined;
      stall = new Promise<void>((resolve) => (release = resolve));
      return release;
    },
    /** Makes the in-transaction audience read return this many more rows. */
    growAudience: (count: number) => {
      extraAudience = count;
    },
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

/** Watches a promise without waiting for it. */
const watch = (work: Promise<unknown>) => {
  const seen = { done: false };
  void work.then(
    () => (seen.done = true),
    () => (seen.done = true),
  );
  return seen;
};

const outcomeOf = (work: Promise<unknown>) =>
  work.then(
    () => 'stored',
    (error: { code?: string }) => error.code ?? 'failed',
  );

describe('FR-029 repair: a removal is not held off by overlapping sends', () => {
  it.each([
    ['the removed member keeps sending', 'parent-1', 'parent-1'],
    ['another member keeps sending', 'parent-2', 'parent-1'],
  ])(
    'F1: a waiting removal goes ahead of later sends when %s',
    async (_label, author, removed) => {
      const w = await buildWorld();
      const release = w.holdNextSend();
      const first = w.send.sendMessage(
        dto({ clientMessageId: 'a' }),
        author,
        TENANT,
      );
      await settle();
      const removal = w.remove(removed);
      await settle();
      const second = outcomeOf(
        w.send.sendMessage(dto({ clientMessageId: 'b' }), author, TENANT),
      );
      await settle();
      release();
      await first;
      await removal;
      const outcome = await second;

      expect(w.log.slice(0, 2)).toEqual([
        'send-committed',
        'removal-committed',
      ]);
      expect(outcome).toBe(
        author === removed ? ErrorCode.OPERATION_NOT_PERMITTED : 'stored',
      );
      const later = w.messages.slice(1).map((m) => m.id);
      expect(
        w.events.filter(
          (e) => e.user_id === removed && later.includes(e.entity_id),
        ),
      ).toEqual([]);
    },
  );

  it('F1: an open send in one group does not hold off a removal in another', async () => {
    const w = await buildWorld();
    w.participants.push(
      { ...member('teacher-a', 'admin'), id: 'q1', conversation_id: 'g2' },
      { ...member('parent-1'), id: 'q2', conversation_id: 'g2' },
    );
    const release = w.holdNextSend();
    const open = w.send.sendMessage(dto(), 'parent-2', TENANT);
    await settle();

    const removal = watch(
      w.removals.removeParticipant('g2', 'parent-1', 'teacher-a', TENANT),
    );
    await settle();

    expect(removal.done).toBe(true);
    release();
    await open;
  });

  it('F4: an uninvolved member marks the group read while a send is open', async () => {
    const w = await buildWorld();
    const release = w.holdNextSend();
    const open = w.send.sendMessage(dto(), 'parent-1', TENANT);
    await settle();

    const markRead = watch(
      advanceConversationReadWatermark(
        w.db,
        CONVERSATION,
        'parent-3',
        TENANT,
        new Date('2026-12-22T09:00:00Z'),
      ),
    );
    await settle();

    expect(markRead.done).toBe(true);
    release();
    await open;
  });
});

describe('FR-029 repair: every tenant and conversation predicate is load-bearing', () => {
  /** The sender leaves g1 mid-send but still has the row given by `other`. */
  const removedFromThisGroupOnly = async (other: Partial<Participant>) => {
    const w = await buildWorld();
    w.participants.push({ ...member('parent-1'), id: 'q1', ...other });
    w.during(0, () => w.remove('parent-1').then(() => undefined));
    return w;
  };

  it.each([
    ['another conversation', { conversation_id: 'g2' }],
    ['another tenant', { tenant_id: 't2' }],
  ])(
    'F5: a membership row in %s does not let a removed sender send',
    async (_label, other) => {
      const w = await removedFromThisGroupOnly(other);

      await expect(
        w.send.sendMessage(dto(), 'parent-1', TENANT),
      ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
      expect(w.messages).toEqual([]);
    },
  );

  it.each([
    ['another conversation', { conversation_id: 'g2' }],
    ['another tenant', { tenant_id: 't2' }],
  ])(
    'F5: a departed sender with a row in %s gets no download capability on replay',
    async (_label, other) => {
      const w = await buildWorld();
      const withFile = dto({ attachmentFileId: 'file-1' });
      await w.send.sendMessage(withFile, 'parent-1', TENANT);
      w.participants.push({ ...member('parent-1'), id: 'q1', ...other });
      await w.remove('parent-1');
      w.sign.mockClear();

      const replay = await w.send.sendMessage(withFile, 'parent-1', TENANT);

      expect(replay.attachmentUrl).toBeNull();
      expect(w.sign).not.toHaveBeenCalled();
    },
  );

  it("F5: another tenant's block does not make the send read the audience", async () => {
    const w = await buildWorld([
      { blocker_id: 'parent-1', blockee_id: 'teacher-a', tenant_id: 't2' },
    ]);

    await w.send.sendMessage(dto(), 'teacher-a', TENANT);

    expect(w.audienceReads).toEqual([]);
  });

  it('F5: only this conversation and this tenant make up the audience that blocks apply to', async () => {
    const w = await buildWorld([
      { blocker_id: 'parent-3', blockee_id: 'teacher-a' },
      { blocker_id: 'other-group', blockee_id: 'teacher-a' },
      { blocker_id: 'other-tenant', blockee_id: 'teacher-a' },
    ]);
    w.participants.push(
      { ...member('other-group'), conversation_id: 'g2' },
      { ...member('other-tenant'), tenant_id: 't2' },
    );

    await w.send.sendMessage(dto(), 'teacher-a', TENANT);

    expect(w.suppressions).toEqual(['parent-3']);
  });

  it('F5: an audience past the ceiling is refused and nothing is stored', async () => {
    const w = await buildWorld([
      { blocker_id: 'parent-3', blockee_id: 'teacher-a' },
    ]);
    w.growAudience(200_000);

    await expect(
      w.send.sendMessage(dto(), 'teacher-a', TENANT),
    ).rejects.toThrow('materialisation ceiling');
    await expectNothingStored(w);
  });
});

describe('FR-001 / US-09.1: a blocked recipient gets no realtime event', () => {
  const recipientsOfEvents = (w: World) =>
    w.events.map((e) => e.user_id).sort();

  it.each([
    ['before the send', false],
    ['between the check and the insert', true],
  ])('F6: a block published %s', async (_label, inWindow) => {
    const block = { blocker_id: 'parent-2', blockee_id: 'teacher-a' };
    const w = await buildWorld(inWindow ? [] : [block]);
    if (inWindow) w.during(0, () => void w.blocks.push(block));

    await w.send.sendMessage(dto(), 'teacher-a', TENANT);

    expect(recipientsOfEvents(w)).toEqual([
      'parent-1',
      'parent-3',
      'teacher-a',
    ]);
  });

  it('F6: only this tenant, this message and the suppressed recipients are named', async () => {
    const w = await buildWorld([
      { blocker_id: 'parent-2', blockee_id: 'teacher-a' },
    ]);

    await w.send.sendMessage(dto(), 'teacher-a', TENANT);

    expect(w.eventDeletes).toEqual([
      {
        tenant_id: TENANT,
        user_id: { in: ['parent-2'] },
        event_type: 'new_message',
        entity_type: 'conversation_message',
        entity_id: 'm1',
      },
    ]);
  });

  it('F6: events of earlier messages are left alone', async () => {
    const w = await buildWorld();
    await w.send.sendMessage(
      dto({ clientMessageId: 'a' }),
      'teacher-a',
      TENANT,
    );
    w.blocks.push({ blocker_id: 'parent-2', blockee_id: 'teacher-a' });

    await w.send.sendMessage(
      dto({ clientMessageId: 'b' }),
      'teacher-a',
      TENANT,
    );

    expect(
      w.events.filter((e) => e.user_id === 'parent-2').map((e) => e.entity_id),
    ).toEqual(['m1']);
  });
});

describe('FR-006: a replay never returns a withheld body', () => {
  const sendThenLeave = async (world?: World) => {
    const w = world ?? (await buildWorld());
    const withFile = dto({ attachmentFileId: 'file-1' });
    await w.send.sendMessage(withFile, 'parent-1', TENANT);
    return { w, withFile };
  };

  it('F7: a departed sender gets the moderated projection of a restricted message', async () => {
    const { w, withFile } = await sendThenLeave();
    await w.remove('parent-1');
    w.moderated.push('m1');

    const replay = await w.send.sendMessage(withFile, 'parent-1', TENANT);

    expect(replay).toMatchObject({
      id: 'm1',
      content: '',
      contentType: 'moderated',
      attachmentUrl: null,
      clientMessageId: 'intent-1',
    });
  });

  it.each([
    ['a current member', false],
    ['a departed sender', true],
  ])(
    'F7: %s gets no body and no file for a retracted message',
    async (_label, leaves) => {
      const { w, withFile } = await sendThenLeave();
      if (leaves) await w.remove('parent-1');
      w.messages[0].is_deleted = true;
      w.sign.mockClear();

      const replay = await w.send.sendMessage(withFile, 'parent-1', TENANT);

      expect(replay).toMatchObject({
        id: 'm1',
        content: '',
        attachmentUrl: null,
        clientMessageId: 'intent-1',
      });
      expect(w.sign).not.toHaveBeenCalled();
    },
  );

  const moderatedView = {
    content: '',
    contentType: 'moderated',
    attachmentUrl: null,
    clientMessageId: 'intent-1',
  };

  it('F8: a current member gets the moderated projection of a restricted message', async () => {
    const { w, withFile } = await sendThenLeave();
    w.moderated.push('m1');
    w.sign.mockClear();

    const replay = await w.send.sendMessage(withFile, 'parent-1', TENANT);

    expect(replay).toMatchObject({ id: 'm1', ...moderatedView });
    expect(w.sign).not.toHaveBeenCalled();
    expect(w.messages).toHaveLength(1);
  });

  it('F8: a current member replay of an unrestricted message is unchanged', async () => {
    const w = await buildWorld();
    const withFile = dto({ attachmentFileId: 'file-1' });
    const first = await w.send.sendMessage(withFile, 'parent-1', TENANT);

    const replay = await w.send.sendMessage(withFile, 'parent-1', TENANT);

    expect(replay).toEqual(first);
    expect(replay).toMatchObject({
      content: 'hello',
      contentType: 'text',
      attachmentUrl: 'https://storage/signed',
    });
  });

  it('F8: a current member who loses the insert race gets the moderated projection', async () => {
    const w = await buildWorld();
    w.during(0, () => {
      w.moderated.push('m-winner');
      w.messages.push({
        id: 'm-winner',
        conversation_id: CONVERSATION,
        tenant_id: TENANT,
        sender_id: 'parent-1',
        content: 'hello',
        message_type: 'text',
        reply_to_id: null,
        attachments: { clientMessageId: 'intent-1', fileId: 'file-1' },
        client_message_id: 'intent-1',
        created_at: new Date('2026-12-22T08:00:00Z'),
        updated_at: new Date('2026-12-22T08:00:00Z'),
        users: null,
      });
    });

    const replay = await w.send.sendMessage(dto(), 'parent-1', TENANT);

    expect(replay).toMatchObject({ id: 'm-winner', ...moderatedView });
    expect(w.sign).not.toHaveBeenCalled();
  });

  it('F8: a current member replay reads the version an upheld appeal restored', async () => {
    const { w, withFile } = await sendThenLeave();
    const checked = new Date('2026-12-22T09:00:00Z');
    Object.assign(w.prisma, {
      comm_message_reports: {
        findMany: async () => [{ id: 'r9', message_id: 'm1' }],
      },
      comm_moderation_remedies: {
        findMany: async () => [
          { report_id: 'r9', target_ref: 'v1', checked_at: checked },
        ],
      },
      conversation_message_versions: {
        findMany: async () => [
          {
            id: 'v1',
            message_id: 'm1',
            content_sanitized: 'the restored version',
            created_at: new Date('2026-12-22T08:30:00Z'),
          },
        ],
      },
    });

    const replay = await w.send.sendMessage(withFile, 'parent-1', TENANT);

    expect(replay).toMatchObject({
      id: 'm1',
      content: 'the restored version',
      attachmentUrl: 'https://storage/signed',
    });
  });
});

describe('FR-029 repair: a member the send check did not cover never receives the message', () => {
  const join = (w: World, other: Partial<Participant> = {}) => {
    w.participants.push({ ...member('parent-4'), ...other });
  };

  const sendWithFile = (w: World) =>
    w.send.sendMessage(
      dto({ attachmentFileId: 'file-1' }),
      'teacher-a',
      TENANT,
    );

  it.each<[string, (w: World) => void]>([
    [
      'while the policy decides',
      (w) => {
        w.prisma.communication_role_permissions.findMany = async () => {
          join(w);
          return [];
        };
      },
    ],
    ['before the lock is taken', (w) => w.during(0, () => join(w))],
    ['as the insert runs', (w) => w.during(1, () => join(w))],
    ['after the insert wrote its events', (w) => w.onInserted(() => join(w))],
  ])(
    'F3: a member added %s refuses the send and nothing is stored',
    async (_label, arrange) => {
      const w = await buildWorld();
      arrange(w);

      await expect(sendWithFile(w)).rejects.toMatchObject({
        code: ErrorCode.STATE_CONFLICT,
      });

      await expectNothingStored(w);
      expect(w.events).toEqual([]);
    },
  );

  it('F3: the retry is checked with the new member and stored once', async () => {
    const w = await buildWorld();
    w.during(0, () => join(w));
    await expect(sendWithFile(w)).rejects.toMatchObject({
      code: ErrorCode.STATE_CONFLICT,
    });

    await sendWithFile(w);

    expect(w.messages).toHaveLength(1);
    expect(await w.pushed()).toEqual([
      'parent-1',
      'parent-2',
      'parent-3',
      'parent-4',
    ]);
  });

  it.each<[string, Partial<Participant>]>([
    ['to another conversation', { conversation_id: 'g2' }],
    ['in another tenant', { tenant_id: 't2' }],
    ['and already gone', { left_at: new Date('2026-12-22T08:00:00Z') }],
  ])('F3: a row added %s does not refuse the send', async (_label, other) => {
    const w = await buildWorld();
    w.during(0, () => join(w, other));

    await sendWithFile(w);

    expect(w.messages).toHaveLength(1);
  });

  it('F3: a member added after the audience check and before the push gets no push', async () => {
    const w = await buildWorld();
    const release = w.holdNextSend();
    const open = sendWithFile(w);
    await settle();
    join(w);
    release();
    await open;

    expect(await w.pushed()).toEqual(['parent-1', 'parent-2', 'parent-3']);
  });
});

describe('FR-029 refused send through POST /messages and the idempotency interceptor', () => {
  const GROUP = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';
  let app: INestApplication<App> | undefined;

  afterEach(async () => {
    await app?.close();
  });

  /** idempotency_keys: a unique key, and writes conditional on the claim. */
  const idempotencyKeys = () => {
    interface Row {
      key: string;
      response: unknown;
    }
    const rows = new Map<string, Row>();
    const held = (where: { key: string; response?: { equals: unknown } }) => {
      const row = rows.get(where.key);
      if (!row || !where.response) return row;
      return JSON.stringify(row.response) ===
        JSON.stringify(where.response.equals)
        ? row
        : undefined;
    };
    type Where = Parameters<typeof held>[0];
    return {
      create: async ({ data }: { data: Row }) => {
        if (rows.has(data.key)) {
          throw new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        rows.set(data.key, { ...data });
        return data;
      },
      findFirst: async ({ where }: { where: Where }) => held(where) ?? null,
      update: async ({ where, data }: { where: Where; data: object }) =>
        Object.assign(rows.get(where.key) as Row, data),
      updateMany: async ({ where, data }: { where: Where; data: object }) => {
        const row = held(where);
        if (row) Object.assign(row, data);
        return { count: row ? 1 : 0 };
      },
      deleteMany: async ({ where }: { where: Where }) => ({
        count: held(where) && rows.delete(where.key) ? 1 : 0,
      }),
    };
  };

  /**
   * The real controller, services, RolesGuard, interceptor and filter. Only the
   * session is stubbed. The capability grant port is the world's fake: the
   * module binds deny-all, so no real wiring admits a sender yet.
   */
  async function serve(dailyLimit: number) {
    const w = await buildWorld();
    w.participants.forEach((row) => (row.conversation_id = GROUP));
    w.prisma.communication_role_permissions.findMany = async () =>
      [
        {
          role: 'admin',
          channel: 'in_app',
          can_send: true,
          can_broadcast: true,
          requires_approval: false,
          daily_limit: dailyLimit,
        },
      ] as never[];
    Object.assign(w.prisma, { idempotency_keys: idempotencyKeys() });
    const module = await Test.createTestingModule({
      controllers: [RealTimeMessagesController],
      providers: [
        MessagesService,
        { provide: MessagesSendService, useValue: w.send },
        { provide: MessagesConversationsService, useValue: {} },
        { provide: MessagesReadService, useValue: {} },
        { provide: MessagesMarkReadService, useValue: {} },
        { provide: PrismaService, useValue: w.db },
        RolesGuard,
        { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: 'teacher-a',
            tenant_id: TENANT,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
    const server = app.getHttpServer();
    const post = (key: string, clientMessageId = 'intent-1') =>
      request(server)
        .post('/messages')
        .set('Idempotency-Key', key)
        .send({ conversationId: GROUP, content: 'hello', clientMessageId });
    return { w, post };
  }

  it('a resend under the same key after the 409 is checked again and stored once, using one daily slot', async () => {
    const { w, post } = await serve(5);
    w.during(0, () => {
      w.participants.push({ ...member('parent-4'), conversation_id: GROUP });
    });

    const refused = await post('key-1');
    expect(refused.status).toBe(409);
    expect(refused.body).toMatchObject({ error: { code: 'STATE.CONFLICT' } });
    expect(w.messages).toEqual([]);
    const slotsAfterRefusal = w.dailySlots();

    const resent = await post('key-1');
    expect({ status: resent.status, body: resent.body }).toMatchObject({
      status: 201,
    });
    expect(slotsAfterRefusal).toBe(0);
    expect(w.messages).toHaveLength(1);
    expect(w.dailySlots()).toBe(1);
    expect(await w.pushed()).toEqual([
      'parent-1',
      'parent-2',
      'parent-3',
      'parent-4',
    ]);
  });

  it('the daily limit still refuses a send past it and stores nothing for it', async () => {
    const { w, post } = await serve(1);
    expect((await post('key-1')).status).toBe(201);

    expect((await post('key-2', 'intent-2')).status).toBe(429);

    expect(w.messages).toHaveLength(1);
    expect(w.dailySlots()).toBe(1);
  });
});
