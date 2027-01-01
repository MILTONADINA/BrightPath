import { ErrorCode } from '../common/errors/error-codes';
import { RICH_CONTENT_SANITIZER_VERSION } from '../common/rich-content-allowlist.helper';
import { CONVERSATION_MESSAGE_SANITIZER_VERSION } from '../messages/conversation-message-sanitizer.helper';
import { createDepartmentAnnouncement } from '../hod/hod-announcement-write.helper';
import { claimParentSchoolMessage } from './communication-parent-message-claim.helper';
import { FinanceMessageTemplatesService } from '../finance/finance-message-templates.service';
import { MiscSmsTemplatesService } from '../misc/misc-sms-templates.service';
import { OrganizationCommunicationCompositionsService } from '../organization/organization-communication-compositions.service';
import { insertSnapshot } from '../record-boundaries/messages/message-audience-snapshot.helper';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { NotificationDeliveryService } from '../notifications/notification-delivery.service';
import { MessagesSendService } from '../messages/messages-send.service';
import { freshMessageAttachmentUrl } from '../messages/messages-attachment.helper';
import { PROMOTED_BUCKET } from '../files/file-object-store.port';
import { ContentType } from '../messages/dto/create-message.dto';
import {
  createOrganizationAnnouncement,
  updateOrganizationAnnouncement,
} from './announcement-organization-scope.helper';
import { publishVersionedAnnouncement } from './announcement-versions/announcement-versions-write.helper';
import { CommunicationsComposeService } from './communications-compose.service';
import { CommunicationTemplatesService } from './communication-templates.service';
import { recordLocaleTemplateWithIntent } from './communication-locale-template.helper';
import { writeNotificationTemplate } from '../notifications/notification-template-write.helper';
import { MessagesService } from './messages.service';
import { CommunicationService } from './communication.service';

// The institution-model authority grant and its audit row are not under test
// here (they have their own row proofs); everything after them runs for real.
jest.mock(
  '../common/capabilities/institution-model-authority.capabilities',
  () => ({
    ...jest.requireActual(
      '../common/capabilities/institution-model-authority.capabilities',
    ),
    assertLeafAuthority: jest.fn(async () => undefined),
    auditAuthority: jest.fn(async () => undefined),
  }),
);

/**
 * features/feature-09 FR-025, whole row (Part 2 of
 * docs/evidence/rows-rows-b-comms-20261127.md). Sentence 1, "Rich content MUST
 * pass an allowlisted versioned sanitizer" (BP-COMMS-MESSAGE-LIFECYCLE-001):
 * every write path that stores communication rich content runs the one shared
 * entry point of common/rich-content-allowlist.helper.ts. The Part 1 and Part 2
 * paths are both driven here through their real helpers and services with a
 * stored-XSS battery (Part 1 also keeps its cases in
 * fr-025-stored-rich-content.spec.ts and messages/messages-sanitized-send.spec.ts);
 * the full path inventory is in the evidence document.
 * Sentence 2, "attachments MUST use the file lifecycle of Feature 15, never a
 * public or provider URL" (BP-FILE-ATTACH-001): a message accepts only the id of
 * a USABLE upload of the sender in the same tenant and school, links it to that
 * one record inside the record's transaction, and a read signs only the promoted
 * immutable version of an object linked to that message.
 * Only Prisma (the database boundary) and the storage signer are doubled.
 */

const HELLO = 'Hello';
const XSS_BATTERY: ReadonlyArray<readonly [string, string]> = [
  ['a script element', `<script>alert(1)</script>${HELLO}`],
  ['an event-handler attribute', `<img src=x onerror=alert(1)>${HELLO}`],
  ['a javascript: URL', `<a href="javascript:alert(1)">${HELLO}</a>`],
  [
    'an SVG payload',
    `<svg onload=alert(1)><script>alert(2)</script></svg>${HELLO}`,
  ],
  ['nested markup', `<scr<script>ipt>alert(1)</script>${HELLO}`],
  ['malformed markup', `<img src=x onerror=alert(1)//${HELLO}`],
  [
    'an allowed element with a forbidden attribute',
    `<b onclick="steal()" style="color:red">${HELLO}</b>`,
  ],
];
const LEGIT =
  '<p>Term <b>dates</b> are <i>out</i>:</p><ul><li>Week 1</li><li>Week 2</li></ul>';
const ALLOWED_BARE_TAG = /^<\/?(b|strong|i|em|br|p|ul|ol|li)>$/;

function expectNeutralised(stored: string): void {
  for (const tag of stored.match(/<[^<]*?>/g) ?? []) {
    expect(tag).toMatch(ALLOWED_BARE_TAG);
  }
  // No markup survives outside the bare allowlisted tags, not even an
  // unterminated tag start: every other "<" is stored as an entity.
  const outsideAllowed = stored.replace(
    /<\/?(b|strong|i|em|br|p|ul|ol|li)>/g,
    '',
  );
  expect(outsideAllowed).not.toMatch(/<\s*[/!?a-z]/i);
  expect(stored.toLowerCase()).not.toContain('javascript:');
  expect(stored).toContain(HELLO);
}

const T = 'tenant-1';
const ORG = 'school-1';
const USER = 'user-1';

type StorePath = (input: string) => Promise<string>;

function lastData(mock: jest.Mock): Record<string, unknown> {
  const calls = mock.mock.calls;
  return calls[calls.length - 1][0].data as Record<string, unknown>;
}

const hodAnnouncement: StorePath = async (content) => {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    announcements: { create: jest.fn().mockResolvedValue({ id: 'a-1' }) },
    announcement_department_recipients: { createMany: jest.fn() },
  };
  const db = {
    departments: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'd-1', name: 'Maths', organization_id: ORG }),
    },
    $transaction: jest.fn((work: (t: typeof tx) => unknown) => work(tx)),
  };
  await createDepartmentAnnouncement(
    db as never,
    {
      tenantId: T,
      departmentId: 'd-1',
      authorId: USER,
      title: 'Notice',
      content,
      targetAudience: 'all',
    },
    // No caller user: headship is checked by the route, not under test here.
    { userId: '' },
  );
  return lastData(tx.announcements.create).content as string;
};

const parentMessage: StorePath = async (body) => {
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    messages: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'm-1' }),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue([{ user_id: 's-1' }]) },
    profiles: { findMany: jest.fn().mockResolvedValue([{ id: 's-1' }]) },
  };
  const db = {
    $transaction: jest.fn((work: (t: typeof tx) => unknown) => work(tx)),
  };
  await claimParentSchoolMessage(db as never, {
    tenantId: T,
    parentId: USER,
    organizationId: ORG,
    subject: 'Question',
    body,
    staffRoles: ['teacher'],
  });
  expect(lastData(tx.messages.create).body).toBe(
    tx.messages.findFirst.mock.calls[0][0].where.body,
  );
  return lastData(tx.messages.create).body as string;
};

function templatesPrisma() {
  const row = { id: 'x-1', tenant_id: T, name: 'n', channel: ['sms'] };
  return {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
    message_templates: {
      create: jest.fn(async ({ data }) => ({ ...row, ...data })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findFirst: jest.fn().mockResolvedValue(row),
    },
    sms_templates: {
      create: jest.fn(async ({ data }) => ({ ...row, ...data })),
      update: jest.fn(async ({ data }) => ({ ...row, ...data })),
      findFirst: jest.fn().mockResolvedValue({ id: 'x-1' }),
    },
  };
}

const financeTemplateCreate: StorePath = async (body) => {
  const db = templatesPrisma();
  await new FinanceMessageTemplatesService(db as never).create(USER, {
    name: 'Reminder',
    type: 'sms',
    body,
  } as never);
  return lastData(db.message_templates.create).body as string;
};

const financeTemplateUpdate: StorePath = async (body) => {
  const db = templatesPrisma();
  await new FinanceMessageTemplatesService(db as never).update(USER, 'x-1', {
    body,
  } as never);
  return lastData(db.message_templates.updateMany).body as string;
};

const smsTemplateCreate: StorePath = async (content) => {
  const db = templatesPrisma();
  await new MiscSmsTemplatesService(db as never).create(USER, {
    name: 'Fees',
    content,
  } as never);
  return lastData(db.sms_templates.create).content as string;
};

const smsTemplateUpdate: StorePath = async (content) => {
  const db = templatesPrisma();
  await new MiscSmsTemplatesService(db as never).update(USER, 'x-1', {
    content,
  } as never);
  return lastData(db.sms_templates.update).content as string;
};

const organizationComposition: StorePath = async (body) => {
  const tx = {
    institution_message_consents: { findMany: jest.fn().mockResolvedValue([]) },
    communication_compositions: {
      create: jest.fn().mockResolvedValue({ id: 'c-1' }),
    },
    communication_audience_snapshots: { createMany: jest.fn() },
  };
  const db = {
    communication_compositions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((work: (t: typeof tx) => unknown) => work(tx)),
  };
  await new OrganizationCommunicationCompositionsService(
    db as never,
    {} as never,
  ).compose(
    { tenantId: T, userId: USER } as never,
    {
      organization_id: ORG,
      purpose_id: 'purpose-1',
      channel: 'in_app',
      content_version: 1,
      body,
      intent_id: 'intent-1',
    } as never,
  );
  return lastData(tx.communication_compositions.create).body as string;
};

const recordBoundariesSnapshot: StorePath = async (body) => {
  const tx = {
    message_audience_snapshots: {
      create: jest.fn().mockResolvedValue({ id: 'snap-1' }),
    },
    file_records: { updateMany: jest.fn() },
    message_recipient_operations: { createMany: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  await insertSnapshot(tx as never, {
    tenantId: T,
    organizationId: ORG,
    kind: 'direct',
    purpose: 'direct',
    senderId: USER,
    classId: null,
    targetUserId: 'u-2',
    body,
    attachmentFileIds: [],
    audienceDigest: 'd',
    recipientUserIds: ['u-2'],
    basis: 'direct_relationship',
    excludedCount: 0,
    exclusionCounts: { no_account: 0 } as never,
    intentId: 'i-1',
    intentDigest: 'd',
  });
  return lastData(tx.message_audience_snapshots.create).body as string;
};

const broadcastDispatch: StorePath = async (message) => {
  const db = {
    profiles: { findMany: jest.fn().mockResolvedValue([]) },
    user_roles: {
      findMany: jest.fn(async (args: { where: { user_id?: string } }) =>
        args.where.user_id ? [{ role: 'admin', organization_id: ORG }] : [],
      ),
    },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: ORG }),
      findMany: jest.fn().mockResolvedValue([{ id: ORG }]),
    },
    broadcast_logs: {
      create: jest.fn().mockResolvedValue({ id: 'b-1' }),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
  };
  db.$transaction.mockImplementation((work: (t: typeof db) => unknown) =>
    work(db),
  );
  await new CommunicationBroadcastDispatchService(
    db as never,
    {
      createBulkNotifications: jest.fn(),
    } as never,
  ).dispatch({
    tenant_id: T,
    sender_id: USER,
    capability_roles: ['admin'],
    message,
    recipient_type: 'all',
  });
  const content = lastData(db.broadcast_logs.create).content as string;
  // The replay key reads the same sanitized body it stores.
  expect(db.broadcast_logs.findFirst.mock.calls[0][0].where.content).toBe(
    content,
  );
  return content;
};

const notificationDelivery: StorePath = async (message) => {
  const tx = {
    notifications: {
      create: jest
        .fn()
        .mockResolvedValue({ id: 'n-1', created_at: new Date(0) }),
    },
    job_queue: { findFirst: jest.fn(), create: jest.fn() },
  };
  const db = {
    $queryRaw: jest.fn().mockResolvedValue([{ guardian_hold: false }]),
    notification_channel_opt_outs: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    profiles: { findFirst: jest.fn().mockResolvedValue(null) },
    notifications: { update: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn((work: (t: typeof tx) => unknown) => work(tx)),
  };
  await new NotificationDeliveryService(
    db as never,
    { sendEmail: jest.fn(), sendSMS: jest.fn() } as never,
    { sendPushNotification: jest.fn() } as never,
    { check: async () => ({ run: true }) } as never,
  ).sendNotification(
    {
      userId: 'u-2',
      tenantId: T,
      title: 'Notice',
      message,
      type: 'info',
      channels: ['in_app'],
    } as never,
    null,
    new Set() as never,
  );
  return lastData(tx.notifications.create).body as string;
};

const PART_2_PATHS: ReadonlyArray<readonly [string, StorePath]> = [
  ['HOD department announcement create', hodAnnouncement],
  ['parent to school message', parentMessage],
  ['finance message template create', financeTemplateCreate],
  ['finance message template update', financeTemplateUpdate],
  ['SMS template create', smsTemplateCreate],
  ['SMS template update', smsTemplateUpdate],
  ['institution communication composition', organizationComposition],
  ['record-boundaries direct/class message snapshot', recordBoundariesSnapshot],
  ['broadcast dispatch log and fan-out', broadcastDispatch],
  ['notification row', notificationDelivery],
];

/**
 * A Prisma double that records every create/update payload per model, for the
 * Part 1 paths below (the same shape as fr-025-stored-rich-content.spec.ts).
 */
function recordingPrisma(
  overrides: Record<string, Record<string, jest.Mock>> = {},
) {
  const writes: Array<{ model: string; data: Record<string, unknown> }> = [];
  const cache = new Map<string, jest.Mock>();
  const op = (model: string, name: string): jest.Mock => {
    const preset = overrides[model]?.[name];
    if (preset) return preset;
    const key = `${model}.${name}`;
    let fn = cache.get(key);
    if (!fn) {
      fn = jest.fn(async (args?: { data?: Record<string, unknown> }) => {
        if (args?.data) writes.push({ model, data: args.data });
        if (name === 'updateMany' || name === 'deleteMany') return { count: 1 };
        if (name === 'findMany') return [];
        if (name === 'findFirst' || name === 'findUnique') return null;
        return { id: `${model}-1`, ...(args?.data ?? {}) };
      });
      cache.set(key, fn);
    }
    return fn;
  };
  const client: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_target, prop: string) => {
        if (prop === '$transaction') {
          return async (fn: (tx: unknown) => unknown) => fn(client);
        }
        if (prop === '$executeRaw') return async () => 0;
        if (prop === 'then') return undefined;
        return new Proxy({}, { get: (_m, name: string) => op(prop, name) });
      },
    },
  );
  /** The value stored in `field` by the only write to `model`. */
  const only = (model: string, field: string): string => {
    const values = writes
      .filter((w) => w.model === model && field in w.data)
      .map((w) => w.data[field]);
    expect(values).toHaveLength(1);
    return values[0] as string;
  };
  return { client, only };
}

const ADMIN_ROLES = [{ role: 'admin', organization_id: ORG }];

const announcementCreate: StorePath = async (content) => {
  const db = recordingPrisma({
    profiles: {
      findUnique: jest.fn(async () => ({ tenant_id: T })),
      findFirst: jest.fn(async () => ({ organization_id: ORG })),
    },
  });
  await createOrganizationAnnouncement(
    db.client as never,
    {
      title: 'T',
      content,
      tenant_id: T,
      author_id: USER,
      target_audience: 'all',
      publish_at: new Date('2026-11-27T08:00:00Z'),
    },
    USER,
    ADMIN_ROLES,
  );
  return db.only('announcements', 'content');
};

const announcementUpdate: StorePath = async (content) => {
  const db = recordingPrisma({
    announcements: { findFirst: jest.fn(async () => ({ id: 'an-1' })) },
  });
  await updateOrganizationAnnouncement(
    db.client as never,
    'an-1',
    { content },
    T,
    ADMIN_ROLES,
  );
  return db.only('announcements', 'content');
};

const versionedAnnouncementPublish: StorePath = async (content) => {
  const db = recordingPrisma();
  await publishVersionedAnnouncement(db.client as never, {
    tenantId: T,
    authorId: USER,
    audience: { organizationId: ORG, audienceRef: 'all', classId: null },
    title: 'T',
    content,
    effectiveAt: new Date('2026-11-27T08:00:00Z'),
    expiresAt: null,
    intentId: 'intent-publish',
  });
  const projection = db.only('announcements', 'content');
  expect(db.only('announcement_versions', 'content')).toBe(projection);
  return projection;
};

const composeDraft: StorePath = async (body) => {
  const db = recordingPrisma();
  await new CommunicationsComposeService(
    db.client as never,
    {} as never,
    {} as never,
  ).createDraft(T, USER, { type: 'email', subject: 'S', body });
  return db.only('communications', 'body');
};

const communicationTemplateCreate: StorePath = async (body) => {
  const db = recordingPrisma();
  await new CommunicationTemplatesService(db.client as never).create(
    T,
    USER,
    ORG,
    {
      template_name: 'one',
      template_type: 'general',
      body_template: body,
      default_channels: ['email'],
    },
  );
  return db.only('communication_templates', 'body_template');
};

const localeTemplate: StorePath = async (body) => {
  const db = recordingPrisma();
  await recordLocaleTemplateWithIntent(db.client as never, T, USER, {
    intent_id: 'intent-locale',
    language_code: 'fr',
    template_key: 'account_recovery',
    body_text: body,
  } as never);
  return db.only('communication_locale_templates', 'body_text');
};

const notificationTemplate: StorePath = async (body) => {
  const db = recordingPrisma();
  await writeNotificationTemplate(db.client as never, T, {
    name: 'three',
    subject: null,
    body,
    channel: 'email',
  });
  return db.only('message_templates', 'body');
};

const legacyMessageCreate: StorePath = async (body) => {
  const db = recordingPrisma({
    profiles: { findUnique: jest.fn(async () => ({ id: USER, tenant_id: T })) },
  });
  await new MessagesService(
    db.client as never,
    {} as never,
    {} as never,
  ).create({ subject: 'S', body } as never, USER);
  return db.only('messages', 'body');
};

const legacyMessageEdit: StorePath = async (body) => {
  const db = recordingPrisma({
    messages: { findFirst: jest.fn(async () => ({ id: 'm-1' })) },
  });
  await new CommunicationService(
    {} as never,
    {} as never,
    {} as never,
    db.client as never,
    {} as never,
  ).updateMessage('m-1', { body }, T, USER);
  return db.only('messages', 'body');
};

const conversationMessageSend: StorePath = async (content) => {
  const tx = {
    conversation_messages: {
      create: jest.fn(async ({ data }) => ({ id: 'msg-1', ...data })),
    },
    file_records: { updateMany: jest.fn() },
    conversations: { update: jest.fn() },
    comm_message_suppressions: { createMany: jest.fn() },
    // FR-029: the send transaction locks, then re-reads authority.
    $queryRaw: jest.fn().mockResolvedValue([]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
    comm_moderation_restrictions: { findMany: jest.fn().mockResolvedValue([]) },
    conversation_participants: {
      findFirst: jest.fn().mockResolvedValue({ id: 'p-1' }),
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  const db = {
    conversation_messages: { findFirst: jest.fn().mockResolvedValue(null) },
    conversation_participants: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn((work: (t: typeof tx) => unknown) => work(tx)),
  };
  await new MessagesSendService(
    db as never,
    { sendNotification: jest.fn() } as never,
    {
      verifyParticipant: jest.fn(),
      toMessageResponse: jest.fn(async (m: { id: string }) => ({ id: m.id })),
    } as never,
    { assertCanSend: jest.fn().mockResolvedValue(new Set<string>()) } as never,
  ).sendMessage(
    { conversationId: 'c-1', content, clientMessageId: 'cm-p1' },
    USER,
    T,
  );
  return lastData(tx.conversation_messages.create).content as string;
};

/**
 * Part 1 paths, driven here as well so that this whole-row title fails when
 * the sanitizer is removed from any communication write path, not only from
 * the paths Part 2 added (verifier finding, 2026-11-27).
 */
const PART_1_PATHS: ReadonlyArray<readonly [string, StorePath]> = [
  ['organization announcement create', announcementCreate],
  ['organization announcement update', announcementUpdate],
  ['versioned announcement publish', versionedAnnouncementPublish],
  ['communications compose draft', composeDraft],
  ['communication template create', communicationTemplateCreate],
  ['communication locale template', localeTemplate],
  ['notification template', notificationTemplate],
  ['legacy message create', legacyMessageCreate],
  ['legacy message edit', legacyMessageEdit],
  ['conversation message send', conversationMessageSend],
];

describe('BP-COMMS-MESSAGE-LIFECYCLE-001 BP-FILE-ATTACH-001 feature-09 FR-025: stored rich content passes the one allowlisted versioned sanitizer on every write path, and attachments use the feature 15 file lifecycle, never a public or provider URL', () => {
  describe.each([...PART_1_PATHS, ...PART_2_PATHS])('%s', (_label, store) => {
    it.each(XSS_BATTERY)(
      'neutralises %s before it is stored',
      async (_k, input) => {
        expectNeutralised(await store(input));
      },
    );

    it('keeps legitimate formatting', async () => {
      await expect(store(LEGIT)).resolves.toBe(LEGIT);
    });
  });

  it('stored content and message history share one rule set and one version', () => {
    expect(CONVERSATION_MESSAGE_SANITIZER_VERSION).toBe(
      RICH_CONTENT_SANITIZER_VERSION,
    );
  });

  describe('attachments', () => {
    const FILE = '0b7a4f8e-2c51-4d0a-9a51-6d1f2f0f0a11';

    function messageWorld(opts: {
      accepted?: Array<{ id: string }>;
      linked?: number;
      organizationId?: string | null;
    }) {
      const committed: Record<string, unknown>[] = [];
      const db = {
        conversation_messages: { findFirst: jest.fn().mockResolvedValue(null) },
        conversation_participants: {
          findMany: jest.fn().mockResolvedValue([]),
        },
        profiles: {
          findFirst: jest.fn().mockResolvedValue({
            organization_id:
              opts.organizationId === undefined ? ORG : opts.organizationId,
          }),
        },
        file_records: {
          findMany: jest.fn().mockResolvedValue(opts.accepted ?? []),
        },
        $transaction: jest.fn(),
      };
      const tx = {
        conversation_messages: {
          create: jest.fn(async ({ data }) => ({ id: 'msg-1', ...data })),
        },
        file_records: {
          updateMany: jest.fn().mockResolvedValue({ count: opts.linked ?? 1 }),
        },
        conversations: { update: jest.fn() },
        comm_message_suppressions: { createMany: jest.fn() },
        // FR-029: the send transaction locks, then re-reads authority.
        $queryRaw: jest.fn().mockResolvedValue([]),
        $executeRaw: jest.fn().mockResolvedValue(1),
        comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
        comm_moderation_restrictions: {
          findMany: jest.fn().mockResolvedValue([]),
        },
        conversation_participants: {
          findFirst: jest.fn().mockResolvedValue({ id: 'p-1' }),
          findMany: jest.fn().mockResolvedValue([]),
        },
      };
      // A throw inside the callback discards the staged rows (rollback).
      db.$transaction.mockImplementation(
        async (work: (t: typeof tx) => Promise<Record<string, unknown>>) => {
          const row = await work(tx);
          committed.push(row);
          return row;
        },
      );
      const service = new MessagesSendService(
        db as never,
        { sendNotification: jest.fn() } as never,
        {
          verifyParticipant: jest.fn(),
          toMessageResponse: jest.fn(async (m: { id: string }) => ({
            id: m.id,
          })),
        } as never,
        {
          assertCanSend: jest.fn().mockResolvedValue(new Set<string>()),
        } as never,
      );
      return { db, tx, committed, service };
    }

    function send(
      service: MessagesSendService,
      ref: { attachmentUrl?: string; attachmentFileId?: string },
    ) {
      return service.sendMessage(
        {
          conversationId: 'c-1',
          content: 'See attached',
          contentType: ContentType.FILE,
          clientMessageId: 'cm-1',
          ...ref,
        },
        USER,
        T,
      );
    }

    it.each([
      ['a public URL', 'https://cdn.example.com/report.pdf'],
      ['a provider media URL', 'https://api.provider.example/media/ME123'],
      [
        'a signed storage URL',
        'https://p.supabase.co/storage/v1/object/sign/uploads/t/a.pdf?token=x',
      ],
      [
        'a public bucket URL',
        'https://p.supabase.co/storage/v1/object/public/uploads/a.pdf',
      ],
      ['a javascript URL', 'javascript:alert(1)'],
    ])(
      'refuses %s as attachment identity before any lookup or write',
      async (_k, url) => {
        const w = messageWorld({ accepted: [{ id: FILE }] });
        await expect(
          send(w.service, { attachmentUrl: url }),
        ).rejects.toMatchObject({
          code: ErrorCode.VALIDATION_FIELD_INVALID,
        });
        expect(w.db.file_records.findMany).not.toHaveBeenCalled();
        expect(w.committed).toEqual([]);
      },
    );

    it('accepts only a USABLE chat upload of the sender in the same tenant and school', async () => {
      const w = messageWorld({ accepted: [] });
      await expect(
        send(w.service, { attachmentFileId: FILE }),
      ).rejects.toMatchObject({
        code: ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
      });
      expect(w.db.file_records.findMany.mock.calls[0][0].where).toEqual({
        id: { in: [FILE] },
        tenant_id: T,
        organization_id: ORG,
        uploaded_by: USER,
        category: 'chat_attachment',
        deleted_at: null,
        lifecycle_state: 'USABLE',
      });
      expect(w.committed).toEqual([]);
    });

    it('refuses an attachment when the sender school cannot be derived (NULL is never a wildcard)', async () => {
      const w = messageWorld({
        accepted: [{ id: FILE }],
        organizationId: null,
      });
      await expect(
        send(w.service, { attachmentFileId: FILE }),
      ).rejects.toMatchObject({
        code: ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
      });
      expect(w.db.file_records.findMany).not.toHaveBeenCalled();
    });

    it('stores only the file id and links the object to this one message in its transaction', async () => {
      const w = messageWorld({ accepted: [{ id: FILE }] });
      await send(w.service, { attachmentFileId: FILE });
      expect(w.committed[0].attachments).toEqual({
        clientMessageId: 'cm-1',
        fileId: FILE,
      });
      expect(w.tx.file_records.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: { in: [FILE] },
          tenant_id: T,
          organization_id: ORG,
          lifecycle_state: 'USABLE',
          attached_entity_id: null,
        }),
        data: expect.objectContaining({
          attached_entity_type: 'conversation_message',
          attached_entity_id: 'msg-1',
        }),
      });
    });

    it('refuses a duplicate link: an object already attached elsewhere rolls the message back', async () => {
      const w = messageWorld({ accepted: [{ id: FILE }], linked: 0 });
      await expect(
        send(w.service, { attachmentFileId: FILE }),
      ).rejects.toMatchObject({
        code: ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
      });
      expect(w.committed).toEqual([]);
    });

    it('links a record-boundaries snapshot attachment to that snapshot, or nothing commits', async () => {
      const tx = {
        message_audience_snapshots: {
          create: jest.fn().mockResolvedValue({ id: 'snap-1' }),
        },
        file_records: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
        message_recipient_operations: { createMany: jest.fn() },
        audit_logs: { create: jest.fn() },
      };
      await expect(
        insertSnapshot(tx as never, {
          tenantId: T,
          organizationId: ORG,
          kind: 'direct',
          purpose: 'direct',
          senderId: USER,
          classId: null,
          targetUserId: 'u-2',
          body: 'See attached',
          attachmentFileIds: [FILE],
          audienceDigest: 'd',
          recipientUserIds: ['u-2'],
          basis: 'direct_relationship',
          excludedCount: 0,
          exclusionCounts: { no_account: 0 } as never,
          intentId: 'i-1',
          intentDigest: 'd',
        }),
      ).rejects.toMatchObject({
        code: ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
      });
      expect(tx.file_records.updateMany.mock.calls[0][0].data).toMatchObject({
        attached_entity_type: 'message_audience_snapshot',
        attached_entity_id: 'snap-1',
      });
      expect(tx.message_recipient_operations.createMany).not.toHaveBeenCalled();
    });

    function readWorld(row: Record<string, unknown> | null) {
      const db = {
        file_records: { findFirst: jest.fn().mockResolvedValue(row) },
      };
      const storage = {
        getSignedDownloadUrl: jest.fn().mockResolvedValue('https://signed/x'),
      };
      return { db, storage };
    }
    const PROMOTED = {
      file_name: 'a.pdf',
      category: 'chat_attachment',
      lifecycle_state: 'USABLE',
      promoted_object_ref: 'promoted/t/a.pdf',
      promoted_digest: 'sha-1',
      verified_digest: 'sha-1',
    };

    it('reads only the promoted immutable version of an object linked to this message', async () => {
      const { db, storage } = readWorld(PROMOTED);
      await expect(
        freshMessageAttachmentUrl(
          db as never,
          storage as never,
          { fileId: FILE },
          T,
          'msg-1',
        ),
      ).resolves.toBe('https://signed/x');
      expect(db.file_records.findFirst.mock.calls[0][0].where).toMatchObject({
        id: FILE,
        tenant_id: T,
        attached_entity_type: 'conversation_message',
        attached_entity_id: 'msg-1',
      });
      expect(storage.getSignedDownloadUrl).toHaveBeenCalledWith(
        'promoted/t/a.pdf',
        'a.pdf',
        'chat_attachment',
        PROMOTED_BUCKET,
      );
    });

    it.each([
      [
        'a legacy stored URL',
        { url: 'https://cdn.example.com/old.png' },
        PROMOTED,
      ],
      ['an object not linked to this message', { fileId: FILE }, null],
      [
        'an object that is not USABLE',
        { fileId: FILE },
        { ...PROMOTED, lifecycle_state: 'QUARANTINED' },
      ],
      [
        'an object with no promoted copy (staging only)',
        { fileId: FILE },
        { ...PROMOTED, promoted_object_ref: null },
      ],
      [
        'a promoted copy whose digest does not match',
        { fileId: FILE },
        { ...PROMOTED, promoted_digest: 'sha-2' },
      ],
    ])('hands out no capability for %s', async (_k, attachments, row) => {
      const { db, storage } = readWorld(row);
      await expect(
        freshMessageAttachmentUrl(
          db as never,
          storage as never,
          attachments,
          T,
          'msg-1',
        ),
      ).resolves.toBeNull();
      expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
    });
  });
});
