import { Global, INestApplication, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DurableProcessAdmissionGuard } from '../common/durable-process/durable-process-admission.guard';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { NotificationService } from '../notifications/notification.service';
import { FilesStorageService } from '../files/files-storage.service';
import { RealTimeMessagesController } from './messages.controller';
import { ConversationsCrudController } from './conversations-crud.controller';
import { MessageVersionsController } from './message-versions/message-versions.controller';
import { MessageVersionsService } from './message-versions/message-versions.service';
import { MessagesService } from './messages.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';
import { MessagesReadService } from './messages-read.service';
import { MessagesMarkReadService } from './messages-mark-read.service';
import { ConversationsCrudService } from './conversations-crud.service';
import { ConversationsParentTeacherService } from './conversations-parent-teacher.service';
import { ConversationMessageVersionsService } from './conversation-message-versions.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { messageReplayView } from './message-replay-view.helper';

jest.mock(
  '../common/capabilities/durable-process-release-comms.capabilities',
  () => ({
    ...jest.requireActual<object>(
      '../common/capabilities/durable-process-release-comms.capabilities',
    ),
    // The history and edit operations are not admitted (LB-07-COMMS); their
    // projection is still required, so admission is opened for these tests only.
    assertDurableCommsOperationAdmitted: jest.fn(),
    assertDurableProcessCapability: jest.fn(),
  }),
);

/**
 * features/feature-09-communication-moderation.md, "FR-006 every reader of a
 * restricted message 2026-12-23": no reader gets the body or the file of a
 * message under a message-scope restriction in force.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const AUTHOR = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const MODERATOR = '44444444-4444-4444-8444-444444444444';
const CONV = '55555555-5555-4555-8555-555555555555';
const FILE = '66666666-6666-4666-8666-666666666666';
const SEEDED = '77777777-7777-4777-8777-777777777777';
const ORG = '88888888-8888-4888-8888-888888888888';
const SIGNED = 'https://files.invalid/signed-capability';

type Row = Record<string, unknown>;

function seededMessage(): Row {
  return {
    id: SEEDED,
    tenant_id: TENANT,
    conversation_id: CONV,
    sender_id: AUTHOR,
    content: 'restricted text',
    message_type: 'file',
    reply_to_id: null,
    attachments: { fileId: FILE, clientMessageId: 'seed-1' },
    client_message_id: 'seed-1',
    is_edited: false,
    is_deleted: false,
    created_at: new Date('2026-11-10T10:00:00Z'),
    updated_at: new Date('2026-11-10T10:00:00Z'),
  };
}

function buildPrisma() {
  const messages: Row[] = [];
  const restricted = new Set<string>();
  const keys = new Map<string, Row>();
  const versions: Row[] = [];
  const failures = { restrictionLookup: false };
  const find = (where: Row) =>
    messages.find(
      (m) =>
        (where.id === undefined || m.id === where.id) &&
        (where.tenant_id === undefined || m.tenant_id === where.tenant_id) &&
        (where.client_message_id === undefined ||
          m.client_message_id === where.client_message_id) &&
        (where.attachments === undefined ||
          (m.attachments as Row).clientMessageId ===
            (where.attachments as { equals: string }).equals),
    ) ?? null;
  const prisma = {
    messages,
    restricted,
    keys,
    versions,
    failures,
    $transaction: jest.fn(),
    // FR-029: the send's uncovered-member statement finds nobody.
    $queryRaw: jest.fn(async (query?: { sql?: string }) =>
      query?.sql?.includes('user_id <> ALL') ? [] : [{ id: SEEDED }],
    ),
    // FR-029: the send transaction takes the membership lock and re-reads blocks.
    $executeRaw: jest.fn().mockResolvedValue(1),
    comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      findFirst: jest.fn().mockResolvedValue({ organization_id: ORG }),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    conversations: {
      update: jest.fn().mockResolvedValue({}),
      findMany: jest.fn(async () => [
        {
          id: CONV,
          tenant_id: TENANT,
          created_by: AUTHOR,
          title: 'Progress',
          is_archived: false,
          last_message_at: new Date('2026-11-10T10:00:00Z'),
          created_at: new Date('2026-11-10T09:00:00Z'),
          conversation_participants: [{ user_id: AUTHOR }, { user_id: OTHER }],
          conversation_messages: messages.slice(-1).map((m) => ({ ...m })),
        },
      ]),
    },
    conversation_participants: {
      findFirst: jest.fn().mockResolvedValue({ id: 'participant-1' }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    conversation_messages: {
      findFirst: jest.fn(async ({ where }: { where: Row }) => find(where)),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = {
          ...seededMessage(),
          ...data,
          id: `99999999-9999-4999-8999-99999999999${messages.length}`,
        };
        messages.push(row);
        return row;
      }),
      update: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
        const row = find(where) as Row;
        Object.assign(row, data);
        return { ...row };
      }),
    },
    conversation_message_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = {
          id: `v-${versions.length + 1}`,
          created_at: new Date('2026-11-10T11:00:00Z'),
          ...data,
        };
        versions.push(row);
        return row;
      }),
      findMany: jest.fn(async () => versions),
    },
    message_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([
        {
          message_id: SEEDED,
          version_no: 1,
          kind: 'ORIGINAL',
          content: 'restricted text',
          attachments: [{ file_id: FILE }],
          audience_user_ids: [AUTHOR, OTHER],
          editor_id: AUTHOR,
          created_at: new Date('2026-11-10T10:00:00Z'),
        },
      ]),
    },
    file_records: {
      findFirst: jest.fn().mockResolvedValue({
        file_name: 'a.pdf',
        category: 'chat_attachment',
        lifecycle_state: 'USABLE',
        promoted_object_ref: 'object-1',
        promoted_digest: 'digest-1',
        verified_digest: 'digest-1',
      }),
    },
    comm_moderation_restrictions: {
      findMany: jest.fn(
        async ({
          where,
        }: {
          where: { scope?: string; message_id: { in: string[] } };
        }) => {
          if (failures.restrictionLookup) throw new Error('lookup down');
          // The sender itself is under no send restriction here.
          if (where.scope === 'conversation_send') return [];
          return where.message_id.in
            .filter((id) => restricted.has(id))
            .map((id) => ({
              report_id: 'report-1',
              step_id: 'step-1',
              message_id: id,
            }));
        },
      ),
    },
    comm_moderation_steps: { findMany: jest.fn().mockResolvedValue([]) },
    comm_message_reports: { findMany: jest.fn().mockResolvedValue([]) },
    idempotency_keys: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        if (keys.has(data.key as string)) {
          throw Object.assign(new Error('duplicate'), { code: 'P2002' });
        }
        keys.set(data.key as string, structuredClone(data));
        return data;
      }),
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        keys.get(where.key as string),
      ),
      update: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
        const row = keys.get(where.key as string) as Row;
        Object.assign(row, JSON.parse(JSON.stringify(data)), {
          expires_at: data.expires_at,
          retain_until: data.retain_until,
        });
        return row;
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
  prisma.$transaction.mockImplementation(
    async (run: (tx: unknown) => unknown) => run(prisma),
  );
  return prisma;
}

type Double = ReturnType<typeof buildPrisma>;

const storage = {
  getSignedDownloadUrl: jest.fn().mockResolvedValue(SIGNED),
};

/** Text, file id and download capability must all be absent. */
function expectWithheld(body: unknown): void {
  const json = JSON.stringify(body);
  expect(json).not.toContain('restricted text');
  expect(json).not.toContain(FILE);
  expect(json).not.toContain(SIGNED);
}

// The live send capability of a replay is proven in
// communication/comm-participant.http.spec.ts; here it is held.
jest.mock('../communication/comm-participant.helper', () => ({
  ...jest.requireActual('../communication/comm-participant.helper'),
  assertReplayingParticipant: jest.fn().mockResolvedValue(undefined),
}));

describe('restricted message: parent-teacher list', () => {
  let prisma: Double;
  let service: ConversationsParentTeacherService;

  beforeEach(() => {
    prisma = buildPrisma();
    prisma.messages.push(seededMessage());
    service = new ConversationsParentTeacherService(prisma as never);
  });

  it.each([
    ['the other participant', OTHER],
    ['the author', AUTHOR],
    ['a participant who moderates', MODERATOR],
  ])('gives %s no text and no file id', async (_who, viewer) => {
    prisma.restricted.add(SEEDED);

    const [conversation] = await service.listParentTeacher(viewer);

    expectWithheld(conversation);
    expect(conversation.last_message).toEqual(
      expect.objectContaining({
        id: SEEDED,
        content: '',
        message_type: 'moderated',
        attachments: { clientMessageId: 'seed-1' },
      }),
    );
  });

  it('withholds the preview when the restriction lookup overflows', async () => {
    prisma.comm_moderation_restrictions.findMany.mockResolvedValueOnce(
      Array.from({ length: 1001 }, () => ({
        report_id: 'report-1',
        step_id: 'step-1',
        message_id: SEEDED,
      })),
    );

    const [conversation] = await service.listParentTeacher(OTHER);

    expectWithheld(conversation);
  });

  it('keeps an unrestricted last message as the stored row', async () => {
    const [conversation] = await service.listParentTeacher(OTHER);

    expect(conversation.last_message).toEqual(seededMessage());
  });
});

@Global()
@Module({
  providers: [{ provide: APP_INTERCEPTOR, useClass: ResponseInterceptor }],
})
class EnvelopeModule {}

describe('restricted message: cached and replayed answers', () => {
  let prisma: Double;
  let app: INestApplication<App>;
  let viewer: string;
  const versionEdit = jest.fn();

  beforeEach(async () => {
    prisma = buildPrisma();
    viewer = AUTHOR;
    versionEdit.mockReset().mockResolvedValue({
      replayed: false,
      version: {
        message_id: SEEDED,
        version_no: 2,
        kind: 'EDIT',
        content: 'restricted text',
        attachments: [],
        audience_user_ids: [AUTHOR, OTHER],
        editor_id: AUTHOR,
        created_at: new Date('2026-11-10T11:00:00Z'),
      },
    });
    // Same order as AppModule: idempotency is registered by the root module and
    // the envelope by an imported one, so what is cached is the envelope.
    const moduleRef = await Test.createTestingModule({
      imports: [EnvelopeModule],
      controllers: [
        RealTimeMessagesController,
        ConversationsCrudController,
        MessageVersionsController,
      ],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
        { provide: PrismaService, useValue: prisma },
        { provide: FilesStorageService, useValue: storage },
        {
          provide: NotificationService,
          useValue: { sendNotification: jest.fn() },
        },
        {
          provide: ConversationSendPolicyService,
          useValue: {
            requireSender: jest.fn().mockResolvedValue(undefined),
            assertCanSend: jest.fn().mockResolvedValue(new Set()),
          },
        },
        { provide: MessageVersionsService, useValue: { edit: versionEdit } },
        { provide: MessagesReadService, useValue: {} },
        { provide: MessagesMarkReadService, useValue: {} },
        MessagesService,
        MessagesConversationsService,
        MessagesSendService,
        ConversationsCrudService,
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(DurableProcessAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.use(
      (req: { user?: unknown }, _res: unknown, next: () => void): void => {
        req.user = { sub: viewer, tenant_id: TENANT };
        next();
      },
    );
    // The participant lookup of the send policy helpers is stubbed out.
    jest
      .spyOn(
        moduleRef.get(MessagesSendService),
        'notifyConversationParticipants',
      )
      .mockResolvedValue(undefined);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const sendRoutes = [
    {
      path: '/messages',
      body: {
        conversationId: CONV,
        content: 'restricted text',
        clientMessageId: 'client-1',
      },
    },
    {
      path: `/conversations/${CONV}/messages`,
      body: { content: 'restricted text', clientMessageId: 'client-1' },
    },
  ];

  function post(path: string, body: object, key?: string) {
    const call = request(app.getHttpServer()).post(path);
    if (key) call.set('Idempotency-Key', key);
    return call.send(body);
  }

  describe.each(sendRoutes)('POST $path', ({ path, body }) => {
    async function sendWithFile(key: string) {
      const first = await post(path, body, key);
      expect(first.status).toBe(201);
      expect(first.body.data.content).toBe('restricted text');
      // The accepted file id the file lifecycle would have stored.
      (prisma.messages[0].attachments as Row).fileId = FILE;
      return first;
    }

    it('gives no text or file to a same-key resend once restricted, and sends once', async () => {
      const first = await sendWithFile('key-1');
      prisma.restricted.add(prisma.messages[0].id as string);

      const again = await post(path, body, 'key-1');

      expect(again.status).toBe(201);
      expectWithheld(again.body);
      expect(again.body.data).toEqual({
        ...first.body.data,
        content: '',
        contentType: 'moderated',
        attachmentUrl: null,
      });
      expect(prisma.conversation_messages.create).toHaveBeenCalledTimes(1);
    });

    it('leaves an unrestricted same-key resend exactly as first answered', async () => {
      const first = await sendWithFile('key-2');

      const again = await post(path, body, 'key-2');

      expect(again.status).toBe(201);
      expect(again.body).toEqual(first.body);
      expect(prisma.conversation_messages.create).toHaveBeenCalledTimes(1);
    });

    it('answers the first view again after the restriction is lifted', async () => {
      const first = await sendWithFile('key-3');
      const id = prisma.messages[0].id as string;
      prisma.restricted.add(id);
      await post(path, body, 'key-3');
      prisma.restricted.delete(id);

      const after = await post(path, body, 'key-3');

      expect(after.body).toEqual(first.body);
    });

    it('answers an error, never the stored body, when the lookup fails', async () => {
      await sendWithFile('key-4');
      prisma.failures.restrictionLookup = true;

      const again = await post(path, body, 'key-4');

      expect(again.status).toBe(500);
      expect(JSON.stringify(again.body)).not.toContain('restricted text');
      expect(prisma.conversation_messages.create).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['a new key', 'key-new'],
      ['no key', undefined],
    ])(
      'gives no text or file to a clientMessageId resend with %s',
      async (_label, key) => {
        await sendWithFile('key-5');
        prisma.restricted.add(prisma.messages[0].id as string);

        const again = await post(path, body, key);

        expect(again.status).toBe(201);
        expectWithheld(again.body);
        expect(again.body.data.contentType).toBe('moderated');
        expect(prisma.conversation_messages.create).toHaveBeenCalledTimes(1);
      },
    );
  });

  describe('PATCH /conversations/messages/:messageId', () => {
    const patch = (key: string) =>
      request(app.getHttpServer())
        .patch(`/conversations/messages/${SEEDED}`)
        .set('Idempotency-Key', key)
        .send({ content: 'restricted text' });

    beforeEach(() => {
      prisma.messages.push(seededMessage());
    });

    it('gives no text or file to a retried edit once restricted, and edits once', async () => {
      const first = await patch('edit-1');
      expect(first.status).toBe(200);
      expect(first.body.data.content).toBe('restricted text');
      prisma.restricted.add(SEEDED);

      const again = await patch('edit-1');

      expect(again.status).toBe(200);
      expectWithheld(again.body);
      expect(again.body.data.contentType).toBe('moderated');
      expect(prisma.conversation_messages.update).toHaveBeenCalledTimes(1);
    });

    it('answers an edit of an already restricted message with the withheld view', async () => {
      prisma.restricted.add(SEEDED);

      const res = await patch('edit-2');

      expect(res.status).toBe(200);
      expectWithheld(res.body);
      expect(res.body.data.contentType).toBe('moderated');
      expect(prisma.conversation_messages.update).toHaveBeenCalledTimes(1);
    });
  });

  it('gives no text to a retried versioned edit once restricted', async () => {
    const edit = () =>
      post(
        `/messages/${SEEDED}/versions`,
        { body: 'restricted text', base_version: 1, intent_id: FILE },
        'version-1',
      );
    const first = await edit();
    expect(first.body.data.content).toBe('restricted text');
    prisma.restricted.add(SEEDED);

    const again = await edit();

    expect(again.body.data).toEqual({ ...first.body.data, content: '' });
    expect(versionEdit).toHaveBeenCalledTimes(1);
  });
});

describe('restricted message: retained version history', () => {
  let prisma: Double;
  const query = {};

  beforeEach(() => {
    prisma = buildPrisma();
    prisma.messages.push(seededMessage());
    prisma.versions.push({
      id: 'v-1',
      version_no: 1,
      kind: 'edited',
      content_sanitized: 'restricted text',
      sanitizer_version: 2,
      actor_id: AUTHOR,
      created_at: new Date('2026-11-10T10:00:00Z'),
    });
  });

  it('gives the sender no version content while restricted', async () => {
    prisma.restricted.add(SEEDED);
    const service = new ConversationMessageVersionsService(prisma as never);

    const page = await service.listVersions(SEEDED, AUTHOR, TENANT, query);

    expect(page.items.map((v) => v.version_no)).toEqual([1]);
    expectWithheld(page);
  });

  it('gives the sender the content when not restricted', async () => {
    const service = new ConversationMessageVersionsService(prisma as never);

    const page = await service.listVersions(SEEDED, AUTHOR, TENANT, query);

    expect(page.items[0].content_sanitized).toBe('restricted text');
  });

  it('gives another participant no version content while restricted', async () => {
    prisma.restricted.add(SEEDED);
    const service = new MessageVersionsService(prisma as never);

    const page = await service.history(SEEDED, query, {
      id: OTHER,
      tenantId: TENANT,
    });

    expect(page.data.map((v) => v.version)).toEqual([1]);
    expectWithheld(page);
  });

  it('gives a participant the version content when not restricted', async () => {
    const service = new MessageVersionsService(prisma as never);

    const page = await service.history(SEEDED, query, {
      id: OTHER,
      tenantId: TENANT,
    });

    expect(page.data[0].content).toBe('restricted text');
  });
});

describe('restricted message: the replay view itself', () => {
  const answer = {
    id: SEEDED,
    content: 'restricted text',
    contentType: 'text',
    attachmentUrl: SIGNED,
  };

  it('projects a cached body that carries no envelope', async () => {
    const prisma = buildPrisma();
    prisma.restricted.add(SEEDED);

    const view = await messageReplayView(prisma as never, TENANT, answer);

    expect(view).toEqual({
      id: SEEDED,
      content: '',
      contentType: 'moderated',
      attachmentUrl: null,
    });
  });

  it('answers with the version an upheld appeal restored', async () => {
    const prisma = buildPrisma();
    prisma.comm_message_reports.findMany.mockResolvedValue([
      { id: 'report-1', message_id: SEEDED },
    ]);
    Object.assign(prisma, {
      comm_moderation_remedies: {
        findMany: jest.fn().mockResolvedValue([
          {
            report_id: 'report-1',
            target_ref: 'v-1',
            checked_at: new Date('2026-11-12T00:00:00Z'),
          },
        ]),
      },
    });
    prisma.conversation_message_versions.findMany.mockResolvedValue([
      {
        id: 'v-1',
        message_id: SEEDED,
        content_sanitized: 'restored text',
        created_at: new Date('2026-11-11T00:00:00Z'),
      },
    ]);

    const view = await messageReplayView(prisma as never, TENANT, answer);

    expect(view).toEqual({ ...answer, content: 'restored text' });
  });

  it('refuses a replay without a tenant', async () => {
    await expect(
      messageReplayView(buildPrisma() as never, undefined, answer),
    ).rejects.toThrow('Tenant context required');
  });
});
