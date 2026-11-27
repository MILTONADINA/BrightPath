import {
  RICH_CONTENT_SANITIZER_VERSION,
  sanitizeRichContent,
  sanitizeStoredRichContent,
} from '../common/rich-content-allowlist.helper';
import {
  createOrganizationAnnouncement,
  updateOrganizationAnnouncement,
} from './announcement-organization-scope.helper';
import {
  appendAnnouncementVersion,
  publishVersionedAnnouncement,
} from './announcement-versions/announcement-versions-write.helper';
import { announcementContentDigest } from './announcement-versions/announcement-version-content.helper';
import { CommunicationsComposeService } from './communications-compose.service';
import { CommunicationTemplatesService } from './communication-templates.service';
import { recordLocaleTemplateWithIntent } from './communication-locale-template.helper';
import { writeNotificationTemplate } from '../notifications/notification-template-write.helper';
import { MessagesService } from './messages.service';
import { CommunicationService } from './communication.service';

/**
 * features/feature-09 FR-025: "Rich content MUST pass an allowlisted versioned
 * sanitizer; attachments MUST use the file lifecycle of Feature 15, never a
 * public or provider URL."
 *
 * Every in-lane communication write path that stores a rich body is driven
 * through its real helper or service with a recording Prisma double, and the
 * stored value is checked against a stored-XSS corpus. The direct-message send
 * and edit paths are covered in src/messages/messages-sanitized-send.spec.ts.
 *
 * NOT_PROVEN for the row (docs/evidence/rows-rows-b-comms-20261127.md): the
 * row's spec line carries no requirement id (feature-09 decision "FR-022..FR-025
 * REQUIREMENT IDS": no registered id covers the whole row, and the sanitizer
 * half (BP-COMMS-MESSAGE-LIFECYCLE-001) and the attachment half
 * (BP-FILE-ATTACH-001) belong to different requirements); the HOD announcement
 * create path (backend/src/hod/hod-announcement-write.helper.ts) is outside this
 * job's lanes and still stores raw content; and the attachment file-lifecycle
 * half is unchanged (caller-supplied signed storage path as identity, legacy
 * stored URL on read).
 */

const TENANT = 'tenant-1';
const ACTOR = 'user-1';
const ORG = 'org-1';
const HOSTILE =
  'Hi <script>steal()</script><img src=x onerror=alert(1)>' +
  '<a href="javascript:alert(2)">link</a><svg onload=alert(3)></svg>' +
  '<iframe src="https://evil.example"></iframe><p onclick="x()">para</p> ' +
  '<b>there</b>';

function expectNeutralised(stored: unknown): void {
  expect(typeof stored).toBe('string');
  const text = stored as string;
  expect(text).not.toMatch(/<\s*\/?\s*(script|img|svg|iframe|a)\b/i);
  expect(text).not.toMatch(/\bon[a-z]+\s*=/i);
  expect(text).not.toMatch(/javascript\s*:/i);
  expect(text).not.toContain('steal()');
  // Allowlisted formatting survives bare; text content survives.
  expect(text).toContain('<p>para</p>');
  expect(text).toContain('<b>there</b>');
  expect(text).toContain('Hi');
  expect(text).toContain('link');
}

type Args = { data?: Record<string, unknown>; where?: Record<string, unknown> };
type Write = { model: string; op: string; data: Record<string, unknown> };

/** A Prisma double that records every create/update payload per model. */
function recordingPrisma(
  overrides: Record<string, Record<string, jest.Mock>> = {},
) {
  const writes: Write[] = [];
  const cache = new Map<string, jest.Mock>();
  const op = (model: string, name: string): jest.Mock => {
    const key = `${model}.${name}`;
    const preset = overrides[model]?.[name];
    if (preset) return preset;
    let fn = cache.get(key);
    if (!fn) {
      fn = jest.fn(async (args?: Args) => {
        if (args?.data) writes.push({ model, op: name, data: args.data });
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
  const stored = (model: string, field: string): unknown[] =>
    writes.filter((w) => w.model === model).map((w) => w.data[field]);
  return { client, writes, stored };
}

describe('NOT_PROVEN: BP-COMMS-MESSAGE-LIFECYCLE-001 FR-025 (the row carries no requirement id: no registered id covers both the sanitizer and the file-lifecycle halves; the HOD announcement path in backend/src/hod is outside this job and stores raw content; the attachment identity is still a caller-supplied signed storage path): stored communication rich content passes the allowlisted versioned sanitizer on every in-lane write path', () => {
  it('the stored-content sanitizer uses the same versioned allowlist, strips unknown markup and never truncates a DTO-bounded body', () => {
    expect(RICH_CONTENT_SANITIZER_VERSION).toBe(2);
    expectNeutralised(sanitizeStoredRichContent(HOSTILE));
    expect(sanitizeStoredRichContent(HOSTILE)).toBe(
      sanitizeRichContent(HOSTILE, 'in_app'),
    );
    const long = `${'a'.repeat(15000)}<script>x()</script>`;
    expect(sanitizeStoredRichContent(long)).toBe('a'.repeat(15000));
    expect(sanitizeRichContent(long, 'in_app')).toHaveLength(10000);
  });

  it('announcement create and update store only the sanitized body', async () => {
    const db = recordingPrisma({
      profiles: {
        findUnique: jest.fn(async () => ({ tenant_id: TENANT })),
        findFirst: jest.fn(async () => ({ organization_id: ORG })),
      },
      announcements: {
        findFirst: jest.fn(async () => ({ id: 'an-1' })),
      },
    });
    await createOrganizationAnnouncement(
      db.client as never,
      {
        title: 'T',
        content: HOSTILE,
        tenant_id: TENANT,
        author_id: ACTOR,
        target_audience: 'all',
        publish_at: new Date('2026-11-27T08:00:00Z'),
      },
      ACTOR,
      [{ role: 'admin', organization_id: ORG }],
    );
    await updateOrganizationAnnouncement(
      db.client as never,
      'an-1',
      { content: HOSTILE },
      TENANT,
      [{ role: 'admin', organization_id: ORG }],
    );
    const stored = db.stored('announcements', 'content');
    expect(stored).toHaveLength(2);
    stored.forEach(expectNeutralised);
  });

  it('a versioned publish and a correction store the sanitized body in the projection and the version, and digest the sanitized body', async () => {
    const db = recordingPrisma();
    const effectiveAt = new Date('2026-11-27T08:00:00Z');
    const published = await publishVersionedAnnouncement(db.client as never, {
      tenantId: TENANT,
      authorId: ACTOR,
      audience: { organizationId: ORG, audienceRef: 'all', classId: null },
      title: 'T',
      content: HOSTILE,
      effectiveAt,
      expiresAt: null,
      intentId: 'intent-publish',
    });
    expect(published.replayed).toBe(false);
    const clean = sanitizeStoredRichContent(HOSTILE);
    expect(db.stored('announcement_versions', 'content_digest')).toEqual([
      announcementContentDigest({
        kind: 'PUBLISH',
        title: 'T',
        content: clean,
        audience_ref: 'all',
        class_id: null,
        effective_at: effectiveAt,
        expires_at: null,
      }),
    ]);

    const latest = {
      id: 'v-1',
      tenant_id: TENANT,
      organization_id: ORG,
      announcement_id: 'an-1',
      version_no: 1,
      kind: 'PUBLISH',
      title: 'T',
      content: 'old',
      audience_ref: 'all',
      target_class_id: null,
      effective_at: effectiveAt,
      expires_at: null,
    };
    const correction = recordingPrisma({
      announcement_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(latest)
          .mockResolvedValueOnce(null),
        create: jest.fn(async (args: Args) => {
          correction.writes.push({
            model: 'announcement_versions',
            op: 'create',
            data: args.data ?? {},
          });
          return { ...latest, ...args.data, id: 'v-2' };
        }),
      },
    });
    await appendAnnouncementVersion(correction.client as never, {
      tenantId: TENANT,
      organizationIds: null,
      announcementId: 'an-1',
      actorId: ACTOR,
      kind: 'CORRECTION',
      baseVersion: 1,
      intentId: 'intent-correct',
      content: HOSTILE,
    });

    const stored = [
      ...db.stored('announcements', 'content'),
      ...db.stored('announcement_versions', 'content'),
      ...correction.stored('announcement_versions', 'content'),
      ...correction.stored('announcements', 'content'),
    ];
    expect(stored).toHaveLength(4);
    stored.forEach(expectNeutralised);
  });

  it('a communications-compose draft stores the sanitized body', async () => {
    const db = recordingPrisma();
    const service = new CommunicationsComposeService(
      db.client as never,
      {} as never,
      {} as never,
    );
    await service.createDraft(TENANT, ACTOR, {
      type: 'email',
      subject: 'S',
      body: HOSTILE,
    });
    const stored = db.stored('communications', 'body');
    expect(stored).toHaveLength(1);
    stored.forEach(expectNeutralised);
  });

  it('communication, locale and notification templates store the sanitized body', async () => {
    const db = recordingPrisma();
    const templates = new CommunicationTemplatesService(db.client as never);
    await templates.create(TENANT, ACTOR, ORG, {
      template_name: 'one',
      template_type: 'general',
      body_template: HOSTILE,
      default_channels: ['email'],
    });
    await templates.setupDefaults(TENANT, ACTOR, ORG, {
      templates: [
        {
          name: 'two',
          category: 'general',
          body: HOSTILE,
          variables: [],
          channel: ['email'],
        },
      ],
    });
    await recordLocaleTemplateWithIntent(db.client as never, TENANT, ACTOR, {
      intent_id: 'intent-locale',
      language_code: 'fr',
      template_key: 'account_recovery',
      body_text: HOSTILE,
    } as never);
    await writeNotificationTemplate(db.client as never, TENANT, {
      name: 'three',
      subject: null,
      body: HOSTILE,
      channel: 'email',
    });

    const stored = [
      ...db.stored('communication_templates', 'body_template'),
      ...db.stored('communication_locale_templates', 'body_text'),
      ...db.stored('message_templates', 'body'),
    ];
    expect(stored).toHaveLength(4);
    stored.forEach(expectNeutralised);
  });

  it('a legacy message create and edit store the sanitized body', async () => {
    const db = recordingPrisma({
      profiles: {
        findUnique: jest.fn(async () => ({ id: ACTOR, tenant_id: TENANT })),
      },
      messages: {
        findFirst: jest.fn(async () => ({ id: 'm-1', sender_id: ACTOR })),
      },
    });
    const messages = new MessagesService(
      db.client as never,
      {} as never,
      {} as never,
    );
    await messages.create({ subject: 'S', body: HOSTILE } as never, ACTOR);
    const communication = new CommunicationService(
      messages,
      {} as never,
      {} as never,
      db.client as never,
      {} as never,
    );
    await communication.updateMessage('m-1', { body: HOSTILE }, TENANT, ACTOR);

    const stored = db.stored('messages', 'body');
    expect(stored).toHaveLength(2);
    stored.forEach(expectNeutralised);
  });
});
