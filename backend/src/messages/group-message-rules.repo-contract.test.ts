/**
 * FR-029 (BP-MESSAGE-GROUP-001) group rules 1-4 over a real PostgreSQL (PGlite)
 * holding the whole migration chain, so the history, unread-count and membership
 * SQL are the real ones. The row stays disabled in FIRST_SCHOOL_PORTAL_V1
 * (OWNER-COMMS-001); nothing here enables or admits it.
 *
 * Reads supabase/migrations, so it is a repository-contract suite
 * (INV-VERIFY-010): run with -c jest.repo-contract.config.js.
 */
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import * as durableComms from '../common/capabilities/durable-process-release-comms.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import {
  MESSAGE_REPORT_PURPOSES,
  MESSAGE_REPORT_REASONS,
} from '../communication/dto/message-report.dto';
import { MessageReportService } from '../communication/message-report.service';
import { authorizedEventRows } from '../events/event-feed-authorization.helper';
import {
  buildSendPath,
  PEOPLE,
  type PersonKey,
  type ProofDb,
  SCHOOL_A,
  seedWorld,
  startProofDb,
  T1,
} from './direct-message-proof.spec-helper';
import { ConversationMessageVersionsService } from './conversation-message-versions.service';
import { ConversationGroupCreationService } from './conversation-group-creation.service';
import {
  CONVERSATION_GROUP_MANAGE_GRANTS,
  type ConversationGroupManageGrantSource,
  StoredConversationGroupManageGrants,
} from './conversation-group-manage-grants';
import { ConversationParticipantsService } from './conversation-participants.service';
import { ConversationsCrudService } from './conversations-crud.service';
import { ConversationType } from './dto/conversation-crud.dto';
import { MessageVersionsService } from './message-versions/message-versions.service';
import { MessagesMarkReadService } from './messages-mark-read.service';
import { MessagesReadService } from './messages-read.service';
import { RealTimeMessagesModule } from './messages.module';

jest.setTimeout(240_000);

const TITLE = 'BP-MESSAGE-GROUP-001 FR-029';
const REFUSED = { code: ErrorCode.OPERATION_NOT_PERMITTED };
const NOT_FOUND = { code: ErrorCode.RESOURCE_NOT_FOUND };

const saved = { ...process.env };
let db: ProofDb;
let path: Awaited<ReturnType<typeof buildSendPath>>;

beforeAll(async () => {
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startProofDb();
  await seedWorld(db.prisma);
  await completeAuthUsers();
  path = await buildSendPath(db.prisma);
});

afterAll(async () => {
  await db?.stop();
  process.env = { ...saved };
});

beforeEach(async () => {
  await path.settle();
  jest.clearAllMocks();
  await db.prisma.$executeRawUnsafe('DELETE FROM notifications');
  // Message versions are append-only, so earlier groups are archived (which
  // every list and unread read excludes) instead of deleted.
  await db.prisma.$executeRawUnsafe(
    'UPDATE conversations SET is_archived = TRUE',
  );
});

/**
 * The replayed `auth.users` stand-in lacks columns that the message reads load
 * through `include: { users: true }`; the platform's table has them.
 */
async function completeAuthUsers(): Promise<void> {
  const text = [
    'aud',
    'role',
    'encrypted_password',
    'confirmation_token',
    'recovery_token',
    'email_change_token_new',
    'email_change',
    'phone',
    'phone_change',
    'phone_change_token',
    'email_change_token_current',
    'reauthentication_token',
  ];
  const times = [
    'email_confirmed_at',
    'invited_at',
    'confirmation_sent_at',
    'recovery_sent_at',
    'email_change_sent_at',
    'last_sign_in_at',
    'created_at',
    'updated_at',
    'phone_confirmed_at',
    'phone_change_sent_at',
    'confirmed_at',
    'banned_until',
    'reauthentication_sent_at',
    'deleted_at',
  ];
  const columns = [
    ...text.map((name) => `${name} text`),
    ...times.map((name) => `${name} timestamptz`),
    'instance_id uuid',
    'raw_app_meta_data jsonb',
    'raw_user_meta_data jsonb',
    'is_super_admin boolean',
    'email_change_confirm_status smallint',
    'is_sso_user boolean NOT NULL DEFAULT FALSE',
    'is_anonymous boolean NOT NULL DEFAULT FALSE',
  ];
  for (const column of columns)
    await db.prisma.$executeRawUnsafe(
      `ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS ${column}`,
    );
}

const id = (key: PersonKey) => PEOPLE[key].id;
const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000);
const tick = () => new Promise((done) => setTimeout(done, 20));

/** A group made by `teacher`, whose named members joined two hours ago. */
async function group(
  members: PersonKey[],
  labels: Partial<Record<PersonKey, string>> = {},
): Promise<string> {
  const conversation = randomUUID();
  await db.prisma
    .$executeRaw`INSERT INTO conversations (id, tenant_id, type, created_by)
    VALUES (${conversation}::uuid, ${T1}::uuid, 'group', ${id('teacher')}::uuid)`;
  for (const key of members) await join(conversation, key, minutesAgo(120));
  for (const [key, role] of Object.entries(labels))
    await db.prisma.conversation_participants.updateMany({
      where: { conversation_id: conversation, user_id: id(key as PersonKey) },
      data: { role },
    });
  return conversation;
}

async function join(conversation: string, key: PersonKey, joinedAt: Date) {
  await db.prisma.conversation_participants.create({
    data: {
      tenant_id: T1,
      conversation_id: conversation,
      user_id: id(key),
      role: key === 'teacher' ? 'admin' : 'member',
      joined_at: joinedAt,
    },
  });
}

function earlier(conversation: string, sender: PersonKey, content = 'Earlier') {
  return db.prisma.conversation_messages.create({
    data: {
      tenant_id: T1,
      conversation_id: conversation,
      sender_id: id(sender),
      content,
      created_at: minutesAgo(60),
    },
  });
}

async function send(
  sender: PersonKey,
  conversation: string,
  content = 'Later',
) {
  await tick();
  const message = await path.service.sendMessage(
    { conversationId: conversation, content, clientMessageId: randomUUID() },
    id(sender),
    T1,
  );
  await path.settle();
  return message;
}

/** The stored group grant is held by the teacher alone unless a test says. */
const teacherManages: ConversationGroupManageGrantSource = {
  isGranted: ({ actorId }) => Promise.resolve(actorId === id('teacher')),
};

const participants = (
  grants: ConversationGroupManageGrantSource = teacherManages,
) =>
  new ConversationParticipantsService(
    db.prisma,
    path.conversations,
    path.policy,
    grants,
  );

const add = (conversation: string, who: PersonKey, by: PersonKey = 'teacher') =>
  participants().addParticipants(conversation, [id(who)], id(by), T1);
const remove = (
  conversation: string,
  who: PersonKey,
  by: PersonKey = 'teacher',
) => participants().removeParticipant(conversation, id(who), id(by), T1);

const crud = () =>
  new ConversationsCrudService(
    db.prisma,
    path.conversations,
    path.service,
    path.policy,
    new ConversationGroupCreationService(
      db.prisma,
      path.policy,
      teacherManages,
    ),
  );
const reads = () => new MessagesReadService(db.prisma, path.conversations);

/** The message ids each history read returns to the viewer, oldest first. */
async function history(conversation: string, viewer: PersonKey) {
  const paged = await path.conversations.listMessages(
    { conversationId: conversation },
    id(viewer),
    T1,
  );
  const threaded = await crud().listMessages(conversation, id(viewer), T1, 100);
  expect(paged.data.map((m) => m.id).reverse()).toEqual(
    threaded.map((m) => m.id),
  );
  return threaded.map((m) => m.id);
}

/** Preview and unread counts the viewer gets from all three reads. */
async function summary(conversation: string, viewer: PersonKey) {
  const one = await reads().getConversation(conversation, id(viewer), T1);
  const list = await reads().listConversations(id(viewer), T1);
  const listed = list.data.find((c) => c.id === conversation);
  const total = await reads().unreadCount(id(viewer), T1);
  return {
    preview: [one.lastMessage?.id ?? null, listed?.lastMessage?.id ?? null],
    unread: [one.unreadCount, listed?.unreadCount, total.count],
  };
}

async function members(conversation: string) {
  const rows = await db.prisma.conversation_participants.findMany({
    where: { conversation_id: conversation, left_at: null },
  });
  return rows.map((row) => row.user_id).sort();
}
const ids = (...keys: PersonKey[]) => keys.map(id).sort();

/** Admits the disabled durable message operations for one proof only. */
async function admitted<T>(run: () => Promise<T>): Promise<T> {
  const spies = [
    jest
      .spyOn(durableComms, 'assertDurableCommsOperationAdmitted')
      .mockImplementation(() => undefined),
    jest
      .spyOn(durableComms, 'assertDurableProcessCapability')
      .mockImplementation(() => undefined),
  ];
  try {
    return await run();
  } finally {
    spies.forEach((spy) => spy.mockRestore());
  }
}
const actor = (key: PersonKey) => ({ id: id(key), tenantId: T1 });

describe(`${TITLE} rule 1: who manages a group`, () => {
  it(`${TITLE} rule 1 role label: a participant labelled admin without the grant adds and removes nobody, the grant holder does both`, async () => {
    const conversation = await group(['teacher', 'hod', 'unrelated'], {
      hod: 'admin',
    });
    await expect(
      add(conversation, 'branchTeacher', 'hod'),
    ).rejects.toMatchObject(REFUSED);
    await expect(
      remove(conversation, 'unrelated', 'hod'),
    ).rejects.toMatchObject(REFUSED);
    expect(await members(conversation)).toEqual(
      ids('teacher', 'hod', 'unrelated'),
    );
    await expect(add(conversation, 'branchTeacher')).resolves.toEqual({
      success: true,
      added: 1,
    });
    await remove(conversation, 'unrelated');
    expect(await members(conversation)).toEqual(
      ids('teacher', 'hod', 'branchTeacher'),
    );
  });

  it(`${TITLE} rule 1 staff path: the group-manage operation is asked for the group's school; refused without it, a holder manages without membership`, async () => {
    const conversation = await group(['teacher', 'hod']);
    const grants = { isGranted: jest.fn().mockResolvedValue(false) };
    const asStaff = () =>
      participants(grants).addParticipants(
        conversation,
        [id('unrelated')],
        id('branchTeacher'),
        T1,
      );
    await expect(asStaff()).rejects.toMatchObject(REFUSED);
    expect(grants.isGranted).toHaveBeenCalledWith({
      tenantId: T1,
      organizationId: SCHOOL_A,
      actorId: id('branchTeacher'),
    });
    grants.isGranted.mockResolvedValue(true);
    await expect(asStaff()).resolves.toEqual({ success: true, added: 1 });
    await participants(grants).removeParticipant(
      conversation,
      id('unrelated'),
      id('branchTeacher'),
      T1,
    );
    expect(await members(conversation)).toEqual(ids('teacher', 'hod'));
  });

  it(`${TITLE} rule 1 product binding: the module binds the stored group grant`, () => {
    const providers = Reflect.getMetadata(
      'providers',
      RealTimeMessagesModule,
    ) as unknown[];
    expect(providers).toContainEqual({
      provide: CONVERSATION_GROUP_MANAGE_GRANTS,
      useClass: StoredConversationGroupManageGrants,
    });
  });
});

describe(`${TITLE} rule 2: a member sees only what was sent after joining`, () => {
  it(`${TITLE} rule 2 new member: history, preview and unread counts hold nothing sent before the join`, async () => {
    const conversation = await group(['teacher', 'hod']);
    const old = await earlier(conversation, 'teacher');
    await add(conversation, 'unrelated');

    expect(await history(conversation, 'unrelated')).toEqual([]);
    expect(await summary(conversation, 'unrelated')).toEqual({
      preview: [null, null],
      unread: [0, 0, 0],
    });

    const later = await send('teacher', conversation);
    expect(await history(conversation, 'unrelated')).toEqual([later.id]);
    expect(await summary(conversation, 'unrelated')).toEqual({
      preview: [later.id, later.id],
      unread: [1, 1, 1],
    });
    // A member from before keeps both.
    expect(await history(conversation, 'hod')).toEqual([old.id, later.id]);
    expect((await summary(conversation, 'hod')).unread).toEqual([2, 2, 2]);
  });

  it(`${TITLE} rule 2 added again: nothing from before the new join returns`, async () => {
    const conversation = await group(['teacher', 'hod', 'unrelated']);
    await earlier(conversation, 'teacher');
    await remove(conversation, 'unrelated');
    await tick();
    await add(conversation, 'unrelated');
    expect(await history(conversation, 'unrelated')).toEqual([]);
    expect(await summary(conversation, 'unrelated')).toEqual({
      preview: [null, null],
      unread: [0, 0, 0],
    });
  });

  it(`${TITLE} rule 2 notification: someone who joins after a message was sent is not notified of it`, async () => {
    const conversation = await group(['teacher', 'hod']);
    // Joined between the message being stored and the push going out.
    await join(conversation, 'unrelated', new Date(Date.now() + 60_000));
    await send('teacher', conversation);
    const notified = await db.prisma.notifications.findMany();
    expect(notified.map((row) => row.recipient_id)).toEqual([id('hod')]);
  });

  it(`${TITLE} rule 2 read acknowledgement: an earlier message cannot be acknowledged`, async () => {
    const conversation = await group(['teacher', 'hod']);
    const old = await earlier(conversation, 'teacher');
    await add(conversation, 'unrelated');
    const marker = new MessagesMarkReadService(db.prisma, path.conversations);
    await expect(
      marker.markAsRead(conversation, old.id, id('unrelated'), T1),
    ).rejects.toMatchObject(NOT_FOUND);
    await expect(
      marker.markAsRead(conversation, old.id, id('hod'), T1),
    ).resolves.toMatchObject({ success: true });
  });

  it(`${TITLE} rule 2 event feed: an earlier message raises no event for the new member`, async () => {
    const conversation = await group(['teacher', 'hod']);
    const old = await earlier(conversation, 'teacher');
    await add(conversation, 'unrelated');
    const event = {
      cursor: 1n,
      id: randomUUID(),
      tenant_id: T1,
      organization_id: null,
      user_id: null,
      event_type: 'new_message',
      entity_type: 'conversation_message',
      entity_id: old.id,
      payload: {},
      created_at: new Date(),
    };
    const seen = (viewer: PersonKey) =>
      authorizedEventRows(
        db.prisma,
        { tenantId: T1, userId: id(viewer) },
        [{ role: 'teacher', organization_id: null }],
        [event],
      );
    await expect(seen('unrelated')).resolves.toEqual([]);
    await expect(seen('hod')).resolves.toEqual([event]);
  });

  it(`${TITLE} rule 2 version history: an earlier message has none for the new member`, async () => {
    const conversation = await group(['teacher', 'hod']);
    const old = await earlier(conversation, 'teacher');
    await add(conversation, 'unrelated');
    const versions = new MessageVersionsService(db.prisma);
    await admitted(async () => {
      await expect(
        versions.history(old.id, {}, actor('unrelated')),
      ).rejects.toMatchObject(NOT_FOUND);
      await expect(
        versions.history(old.id, {}, actor('hod')),
      ).resolves.toMatchObject({ data: [] });
    });
  });
});

describe(`${TITLE} rule 2: reporting`, () => {
  it(`${TITLE} rule 2 report: a message sent before the join cannot be reported`, async () => {
    const conversation = await group(['teacher', 'hod']);
    const old = await earlier(conversation, 'teacher');
    await add(conversation, 'unrelated');
    // The capability has no grant source in the product; granted for this proof.
    const reports = new MessageReportService(db.prisma, {
      isGranted: () => Promise.resolve(true),
    });
    const report = (viewer: PersonKey) =>
      reports.create(T1, id(viewer), {
        intent_id: randomUUID(),
        conversation_id: conversation,
        message_id: old.id,
        purpose: MESSAGE_REPORT_PURPOSES[0],
        reason_code: MESSAGE_REPORT_REASONS[0],
      });
    await expect(report('unrelated')).rejects.toThrow(
      'REPORT_MESSAGE_UNAVAILABLE',
    );
    await expect(report('hod')).resolves.toMatchObject({ message_id: old.id });
  });
});

describe(`${TITLE} rule 3: removal ends access, the sent messages stay`, () => {
  it(`${TITLE} rule 3 own messages: a removed member reads, edits, retracts and sends nothing; the others still see what they sent`, async () => {
    const conversation = await group(['teacher', 'hod', 'unrelated']);
    const own = await send('unrelated', conversation, 'My own words');
    await remove(conversation, 'unrelated');
    const viewer = id('unrelated');
    await expect(history(conversation, 'unrelated')).rejects.toMatchObject(
      REFUSED,
    );
    await expect(send('unrelated', conversation)).rejects.toMatchObject(
      REFUSED,
    );
    await expect(
      crud().editMessage(own.id, { content: 'Changed' }, viewer, T1),
    ).rejects.toMatchObject(REFUSED);
    await expect(
      crud().deleteMessage(own.id, viewer, T1),
    ).rejects.toMatchObject(REFUSED);
    await expect(
      new ConversationMessageVersionsService(db.prisma).listVersions(
        own.id,
        viewer,
        T1,
        {},
      ),
    ).rejects.toMatchObject(REFUSED);
    const left = await crud().listMessages(conversation, id('hod'), T1, 100);
    expect(left.map((m) => [m.id, m.content])).toEqual([
      [own.id, 'My own words'],
    ]);
  });

  it(`${TITLE} rule 3 durable edit and retraction: both refuse a removed member`, async () => {
    const conversation = await group(['teacher', 'hod', 'unrelated']);
    const own = await send('unrelated', conversation);
    await remove(conversation, 'unrelated');
    const versions = new MessageVersionsService(db.prisma);
    await admitted(async () => {
      await expect(
        versions.retract(own.id, randomUUID(), actor('unrelated')),
      ).rejects.toMatchObject(REFUSED);
      await expect(
        versions.edit(
          own.id,
          { body: 'Changed', baseVersion: 1, intentId: randomUUID() },
          actor('unrelated'),
        ),
      ).rejects.toBeDefined();
    });
    const row = await db.prisma.conversation_messages.findUnique({
      where: { id: own.id },
    });
    expect([row?.is_deleted, row?.content]).toEqual([false, 'Later']);
  });

  it(`${TITLE} rule 3 notification: a group notification stores no message text, so none stays with a removed member`, async () => {
    const conversation = await group(['teacher', 'hod', 'unrelated']);
    await send('teacher', conversation, 'Confidential plan');
    await remove(conversation, 'unrelated');
    const rows = await db.prisma.notifications.findMany();
    expect(rows.map((row) => row.recipient_id).sort()).toEqual(
      ids('hod', 'unrelated'),
    );
    expect(JSON.stringify(rows)).not.toContain('Confidential');
  });
});

describe(`${TITLE} rule 4: every addition and removal is recorded`, () => {
  async function record(conversation: string) {
    const rows = await db.prisma.audit_logs.findMany({
      where: {
        tenant_id: T1,
        resource_type: 'conversation',
        resource_id: conversation,
      },
    });
    for (const row of rows) {
      expect(row.created_at).toBeInstanceOf(Date);
      expect(row.school_id).toBe(SCHOOL_A);
    }
    return rows
      .map((row) => {
        const changes = row.changes as { member_user_id?: string } | null;
        return `${row.action} by ${row.user_id} of ${changes?.member_user_id}`;
      })
      .sort();
  }
  const added = (who: PersonKey, by: PersonKey = 'teacher') =>
    `conversation.member.add by ${id(by)} of ${id(who)}`;
  const removed = (who: PersonKey, by: PersonKey = 'teacher') =>
    `conversation.member.remove by ${id(by)} of ${id(who)}`;

  it(`${TITLE} rule 4 creation: the members named when a group is created are recorded`, async () => {
    const created = await crud().createConversation(
      {
        type: ConversationType.GROUP,
        name: 'Science staff',
        participant_ids: [id('hod'), id('unrelated')],
      },
      id('teacher'),
      T1,
    );
    expect(await record(created.id)).toEqual(
      [added('teacher'), added('hod'), added('unrelated')].sort(),
    );
  });

  it(`${TITLE} rule 4 changes: each addition and removal is recorded once; a call that changes nothing records nothing`, async () => {
    const conversation = await group(['teacher', 'hod', 'unrelated']);
    await add(conversation, 'branchTeacher');
    await add(conversation, 'branchTeacher');
    await remove(conversation, 'unrelated');
    await remove(conversation, 'unrelated');
    await remove(conversation, 'hod', 'hod');
    await add(conversation, 'unrelated');
    expect(await record(conversation)).toEqual(
      [
        added('branchTeacher'),
        removed('unrelated'),
        removed('hod', 'hod'),
        added('unrelated'),
      ].sort(),
    );
  });
});
