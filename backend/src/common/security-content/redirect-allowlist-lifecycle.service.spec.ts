import { Test } from '@nestjs/testing';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { GovernedFakeDb, refusalOf } from './governed-fake-db.spec-helper';
import {
  REFUSING_PLATFORM_OPERATORS,
  type PlatformOperatorPort,
} from './governed-record.helper';
import { RedirectAllowlistLifecycleService } from './redirect-allowlist-lifecycle.service';
import { PublishedRedirectVersions } from './redirect-allowlist-published.service';
import { RedirectAllowlistService } from './redirect-allowlist.service';
import { SecurityContentModule } from './security-content.module';

const intent = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NOW = () => new Date(Date.now() + 1000);
const operators: PlatformOperatorPort = {
  mayDraft: (_f, person) => Promise.resolve(person === 'drafter'),
  mayApprove: (_f, person) =>
    Promise.resolve(['approver', 'drafter'].includes(person)),
};
/** A whole origin is approved only by writing `/`. */
const whole = (origins: string[]) =>
  origins.map((origin) => ({ origin, path_prefix: '/' }));
const content = (n: number, origins: string[], surface = 'portal') => ({
  intent_id: intent(n),
  reason: 'domain change',
  surface: surface as 'portal',
  entries: whole(origins),
});

function build(port: PlatformOperatorPort = operators) {
  const db = new GovernedFakeDb();
  db.seed('redirect_allowlist', {
    surface: 'portal',
    origin: 'https://legacy.example.org',
    path_prefix: '/reset',
    valid_from: new Date(0),
    valid_to: null,
  });
  const reader = new RedirectAllowlistService(
    db.client,
    new PublishedRedirectVersions(db.client),
  );
  const service = new RedirectAllowlistLifecycleService(db.client, port);
  const approve = (n: number, id: string) =>
    service.publish('approver', id, {
      intent_id: intent(n),
      reason: 'approved',
    });
  const publish = async (n: number, origins: string[], surface?: string) => {
    const draft = await service.draft('drafter', content(n, origins, surface));
    return approve(n + 500, draft.id);
  };
  const allowed = (target: string, surface: 'portal' | 'api' = 'portal') =>
    reader.assertRedirectAllowed(target, surface, NOW()).then(
      () => true,
      () => false,
    );
  return { db, service, reader, approve, publish, allowed };
}

describe('feature 33 FR-020 redirect allowlist lifecycle', () => {
  it('AC3 with no version in force behaves as today: the legacy rows, else nothing', async () => {
    const { service, allowed } = build();
    expect(await allowed('https://legacy.example.org/reset')).toBe(true);
    expect(await allowed('https://legacy.example.org/other')).toBe(false);
    expect(await allowed('https://new.example.org/reset')).toBe(false);
    expect(await allowed('https://legacy.example.org/reset', 'api')).toBe(
      false,
    );
    // A draft changes nothing.
    await service.draft('drafter', content(1, ['https://new.example.org']));
    expect(await allowed('https://new.example.org/reset')).toBe(false);
    expect(await allowed('https://legacy.example.org/reset')).toBe(true);
    expect(await service.inForce('approver', 'portal')).toEqual({
      available: false,
      entries: null,
    });
  });

  it('AC2/AC3 a published version replaces the list for its surface only', async () => {
    const { db, service, publish, allowed } = build();
    expect((await publish(1, ['https://a.example.org'])).version).toBe(1);
    expect(await allowed('https://a.example.org/reset')).toBe(true);
    expect(await allowed('https://legacy.example.org/reset')).toBe(false);
    expect(await allowed('http://a.example.org/reset')).toBe(false);
    expect(await allowed('https://a.example.org:8443/reset')).toBe(false);
    expect(await allowed('https://sub.a.example.org/reset')).toBe(false);
    await publish(2, ['https://b.example.org']);
    await service.draft('drafter', content(3, ['https://c.example.org']));
    expect(await allowed('https://b.example.org/x')).toBe(true);
    expect(await allowed('https://a.example.org/x')).toBe(false);
    expect(await allowed('https://c.example.org/x')).toBe(false);
    expect(await service.inForce('drafter', 'portal')).toEqual({
      available: true,
      entries: whole(['https://b.example.org']),
    });
    expect((await service.inForce('drafter', 'api')).available).toBe(false);
    await publish(4, []);
    expect(await allowed('https://b.example.org/x')).toBe(false);
    expect(await allowed('https://legacy.example.org/reset')).toBe(false);
    expect(db.rows('redirect_allowlist')).toHaveLength(1);
    expect(db.rows('control_plane_audit_facts')).toHaveLength(7);
  });

  it('a publication that is not yet in force at the transaction time is not read', async () => {
    const { db, publish, reader } = build();
    await publish(1, ['https://a.example.org']);
    const [row] = db.rows('redirect_allowlist_version_publications');
    row.published_at = new Date('2100-01-01T00:00:00Z');
    expect(await reader.entriesFor('portal', new Date())).toEqual([
      {
        surface: 'portal',
        origin: 'https://legacy.example.org',
        pathPrefix: '/reset',
      },
    ]);
  });

  it('allows nothing when a publication has no readable draft', async () => {
    const { db, publish, allowed } = build();
    await publish(1, ['https://a.example.org']);
    db.tables.redirect_allowlist_version_drafts = [];
    expect(await allowed('https://a.example.org/x')).toBe(false);
    expect(await allowed('https://legacy.example.org/reset')).toBe(false);
  });

  it.each([
    'https://*.example.org',
    'https://a.example.org/',
    'https://a.example.org/path',
    'https://a.example.org:443',
    'https://user@a.example.org',
    'http://a.example.org',
    'HTTPS://A.example.org',
    'a.example.org',
    'https://',
  ])('refuses the origin %s', async (origin) => {
    const { db, service } = build();
    expect(
      await refusalOf(service.draft('drafter', content(1, [origin]))),
    ).toMatchObject({ code: 'SECURITY.VERSION.INVALID', status: 422 });
    expect(db.rows('redirect_allowlist_version_drafts')).toHaveLength(0);
  });

  it.each([
    '',
    'reset',
    '/a/../b',
    '/a/./b',
    '/a//b',
    '/a/%2e%2e/b',
    '/*',
    '/a?x=1',
    '/a#f',
    '/a b',
    '/a\\b',
  ])('refuses the path %j (F1)', async (path_prefix) => {
    const { db, service } = build();
    const draft = {
      ...content(1, []),
      entries: [{ origin: 'https://a.example.org', path_prefix }],
    };
    expect(await refusalOf(service.draft('drafter', draft))).toMatchObject({
      code: 'SECURITY.VERSION.INVALID',
      status: 422,
      details: { field: 'entries', count: 1 },
    });
    expect(db.rows('redirect_allowlist_version_drafts')).toHaveLength(0);
  });

  it('keeps each path with its own origin, once each (F1)', async () => {
    const { service, approve, allowed } = build();
    const draft = await service.draft('drafter', {
      ...content(1, []),
      entries: [
        { origin: 'https://b.example.org', path_prefix: '/two' },
        { origin: 'https://a.example.org', path_prefix: '/one' },
        { origin: 'https://b.example.org', path_prefix: '/two' },
      ],
    });
    expect([draft.origins, draft.path_prefixes]).toEqual([
      ['https://a.example.org', 'https://b.example.org'],
      ['/one', '/two'],
    ]);
    await approve(2, draft.id);
    expect(await allowed('https://a.example.org/one')).toBe(true);
    expect(await allowed('https://b.example.org/two')).toBe(true);
    expect(await allowed('https://a.example.org/two')).toBe(false);
    expect(await allowed('https://b.example.org/one')).toBe(false);
    expect(await service.inForce('drafter', 'portal')).toEqual({
      available: true,
      entries: [
        { origin: 'https://a.example.org', path_prefix: '/one' },
        { origin: 'https://b.example.org', path_prefix: '/two' },
      ],
    });
  });

  it('admits exact origins with a port and a local http origin', async () => {
    const { publish, allowed } = build();
    await publish(1, ['http://localhost:8080', 'https://a.example.org:8443']);
    expect(await allowed('http://localhost:8080/x')).toBe(true);
    expect(await allowed('https://a.example.org:8443/x')).toBe(true);
  });

  it('AC2 refuses the drafter and people no port names', async () => {
    const { db, service } = build();
    const draft = await service.draft(
      'drafter',
      content(1, ['https://a.example.org']),
    );
    const body = { intent_id: intent(2), reason: 'self' };
    expect(
      await refusalOf(service.publish('drafter', draft.id, body)),
    ).toMatchObject({ code: 'SECURITY.VERSION.SELF_APPROVAL' });
    expect(
      await refusalOf(service.publish('stranger', draft.id, body)),
    ).toMatchObject({ code: 'SECURITY.VERSION.OPERATOR_REQUIRED' });
    expect(db.rows('redirect_allowlist_version_publications')).toHaveLength(0);
    const closed = build(REFUSING_PLATFORM_OPERATORS);
    for (const work of [
      () => closed.service.draft('drafter', content(1, [])),
      () => closed.approve(2, intent(9)),
      () => closed.service.listDrafts('approver', 'portal', {}),
      () => closed.service.listVersions('approver', 'portal', {}),
      () => closed.service.inForce('approver', 'portal'),
    ]) {
      expect(await refusalOf(work())).toMatchObject({
        code: 'SECURITY.VERSION.OPERATOR_REQUIRED',
      });
    }
  });

  it('AC2 refuses a read when the operator port answers a string (F7)', async () => {
    const { service } = build({
      mayDraft: () => Promise.resolve(false),
      mayApprove: () => Promise.resolve(JSON.parse('"no"')),
    });
    expect(
      await refusalOf(service.listDrafts('approver', 'portal', {})),
    ).toMatchObject({ code: 'SECURITY.VERSION.OPERATOR_REQUIRED' });
  });

  it('refuses stale, repeated and unknown publications; a replay applies once', async () => {
    const { db, service, approve } = build();
    const older = await service.draft('drafter', content(1, []));
    const newer = await service.draft('drafter', content(2, []));
    expect((await service.draft('drafter', content(2, []))).id).toBe(newer.id);
    const first = await approve(3, newer.id);
    expect(await approve(3, newer.id)).toEqual(first);
    for (const [n, id, code] of [
      [4, older.id, 'SECURITY.VERSION.STALE'],
      [5, newer.id, 'SECURITY.VERSION.ALREADY_PUBLISHED'],
      [6, intent(999), 'SECURITY.RECORD.NOT_FOUND'],
      [3, older.id, 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST'],
    ] as const) {
      expect(await refusalOf(approve(n, id))).toMatchObject({ code });
    }
    expect(db.rows('redirect_allowlist_version_publications')).toHaveLength(1);
    jest
      .spyOn(db.client as never as { $transaction(): never }, '$transaction')
      .mockImplementationOnce(() => {
        throw Object.assign(new Error('lost'), { code: 'P2002' });
      });
    expect(await refusalOf(approve(7, older.id))).toMatchObject({
      code: 'SECURITY.VERSION.STALE',
    });
  });

  // With the next number free, no unique key stands in for the stale check.
  it('refuses a draft when a newer version leaves the next number free (F2)', async () => {
    const { db, service, approve, publish } = build();
    await publish(1, []);
    const older = await service.draft('drafter', content(2, []));
    db.seed('redirect_allowlist_version_publications', {
      surface: 'portal',
      version: 3,
    });
    expect(await refusalOf(approve(3, older.id))).toMatchObject({
      code: 'SECURITY.VERSION.STALE',
      status: 409,
    });
    expect(db.rows('redirect_allowlist_version_publications')).toHaveLength(2);
  });

  it('paginates drafts and versions', async () => {
    const { service, publish } = build();
    for (const n of [1, 2, 3]) await publish(n, []);
    for (const list of ['listDrafts', 'listVersions'] as const) {
      const head = await service[list]('drafter', 'portal', { limit: 2 });
      expect(head.has_more).toBe(true);
      const tail = await service[list]('drafter', 'portal', {
        limit: 2,
        cursor: head.next_cursor ?? undefined,
      });
      expect(tail.data).toHaveLength(1);
      expect(
        await refusalOf(
          service[list]('drafter', 'portal', { cursor: intent(999) }),
        ),
      ).toMatchObject({ code: 'SECURITY.VERSION.INVALID' });
    }
  });

  const stored = (
    db: GovernedFakeDb,
    origins: string[],
    pathPrefixes: string[],
  ) => {
    const draft = db.seed('redirect_allowlist_version_drafts', {
      surface: 'portal',
      origins,
      path_prefixes: pathPrefixes,
    });
    db.seed('redirect_allowlist_version_publications', {
      draft_id: draft.id,
      surface: 'portal',
      version: 1,
      published_at: new Date(0),
    });
  };

  it('a published entry admits its path and below, never another path (F1)', async () => {
    const { db, allowed } = build();
    stored(db, ['https://portal.example.org'], ['/reset-password']);
    expect(await allowed('https://portal.example.org/reset-password')).toBe(
      true,
    );
    expect(await allowed('https://portal.example.org/reset-password/x')).toBe(
      true,
    );
    for (const path of ['/any/other/path', '/reset-passwordx', '/']) {
      expect(await allowed(`https://portal.example.org${path}`)).toBe(false);
    }
  });

  it('a stored entry with no path admits nothing (F1)', async () => {
    const { db, allowed } = build();
    stored(db, ['https://portal.example.org'], []);
    expect(await allowed('https://portal.example.org/')).toBe(false);
    expect(await allowed('https://portal.example.org/reset-password')).toBe(
      false,
    );
  });

  it('the reader drops a stored origin that is not exact (F12)', async () => {
    const { db, reader } = build();
    stored(
      db,
      [
        'https://a.example.org:443',
        'https://127.1',
        'https://b.example.org\nhttps://c.example.org',
        'https://ok.example.org',
      ],
      ['/', '/', '/', '/'],
    );
    expect(await reader.entriesFor('portal', new Date())).toEqual([
      {
        surface: 'portal',
        origin: 'https://ok.example.org',
        pathPrefix: '/',
      },
    ]);
  });

  it('binds lists, cursors and version numbers to one surface (F11)', async () => {
    const { db, service, publish } = build();
    expect((await publish(1, [], 'portal')).version).toBe(1);
    expect((await publish(2, [], 'portal')).version).toBe(2);
    // The second surface numbers its own versions from 1.
    expect((await publish(3, [], 'api')).version).toBe(1);
    for (const [list, table] of [
      ['listDrafts', 'redirect_allowlist_version_drafts'],
      ['listVersions', 'redirect_allowlist_version_publications'],
    ] as const) {
      const api = await service[list]('drafter', 'api', {});
      expect(api.data.map((row) => row.surface)).toEqual(['api']);
      const portal = db.rows(table).find((row) => row.surface === 'portal');
      expect(
        await refusalOf(
          service[list]('drafter', 'api', { cursor: portal?.id as string }),
        ),
      ).toMatchObject({ code: 'SECURITY.VERSION.INVALID' });
    }
  });

  it('the reader module gives the service its published versions', async () => {
    const { db, publish } = build();
    await publish(1, ['https://a.example.org']);
    const module = await Test.createTestingModule({
      // PrismaModule is global in the application.
      imports: [PrismaModule, SecurityContentModule],
    })
      .overrideProvider(PrismaService)
      .useValue(db.client)
      .compile();
    const reader = module.get(RedirectAllowlistService, { strict: false });
    expect(await reader.entriesFor('portal', NOW())).toEqual([
      {
        surface: 'portal',
        origin: 'https://a.example.org',
        pathPrefix: '/',
      },
    ]);
  });
});
