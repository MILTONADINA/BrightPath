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
/** A signed-in person with a provider session the fake elevates. */
const as = (personId: string) => ({ personId, sessionId: 'session-1' });
const NOW = () => new Date(Date.now() + 1000);
const operators: PlatformOperatorPort = {
  mayDraft: (_f, person) => Promise.resolve(person === 'drafter'),
  mayApprove: (_f, person) =>
    Promise.resolve(['approver', 'drafter'].includes(person)),
};
const content = (n: number, origins: string[], surface = 'portal') => ({
  intent_id: intent(n),
  reason: 'domain change',
  surface: surface as 'portal',
  origins,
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
    service.publish(as('approver'), id, {
      intent_id: intent(n),
      reason: 'approved',
      base_version: (db
        .rows('redirect_allowlist_version_drafts')
        .find((row) => row.id === id)?.base_version ?? 0) as number,
    });
  const publish = async (n: number, origins: string[], surface?: string) => {
    const draft = await service.draft(
      as('drafter'),
      content(n, origins, surface),
    );
    return approve(n + 500, draft.id);
  };
  const allowed = (target: string, surface: 'portal' | 'api' = 'portal') =>
    reader.assertRedirectAllowed(target, surface, NOW()).then(
      () => true,
      () => false,
    );
  return { db, service, reader, approve, publish, allowed };
}

describe('feature 33 FR-032redirect allowlist lifecycle', () => {
  it('AC3 with no version in force behaves as today: the legacy rows, else nothing', async () => {
    const { service, allowed } = build();
    expect(await allowed('https://legacy.example.org/reset')).toBe(true);
    expect(await allowed('https://legacy.example.org/other')).toBe(false);
    expect(await allowed('https://new.example.org/reset')).toBe(false);
    expect(await allowed('https://legacy.example.org/reset', 'api')).toBe(
      false,
    );
    // A draft changes nothing.
    await service.draft(as('drafter'), content(1, ['https://new.example.org']));
    expect(await allowed('https://new.example.org/reset')).toBe(false);
    expect(await allowed('https://legacy.example.org/reset')).toBe(true);
    expect(await service.inForce('approver', 'portal')).toEqual({
      available: false,
      origins: null,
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
    await service.draft(as('drafter'), content(3, ['https://c.example.org']));
    expect(await allowed('https://b.example.org/x')).toBe(true);
    expect(await allowed('https://a.example.org/x')).toBe(false);
    expect(await allowed('https://c.example.org/x')).toBe(false);
    expect(await service.inForce('drafter', 'portal')).toEqual({
      available: true,
      origins: ['https://b.example.org'],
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
      await refusalOf(service.draft(as('drafter'), content(1, [origin]))),
    ).toMatchObject({ code: 'SECURITY.VERSION.INVALID', status: 422 });
    expect(db.rows('redirect_allowlist_version_drafts')).toHaveLength(0);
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
      as('drafter'),
      content(1, ['https://a.example.org']),
    );
    const body = { intent_id: intent(2), reason: 'self', base_version: 0 };
    expect(
      await refusalOf(service.publish(as('drafter'), draft.id, body)),
    ).toMatchObject({ code: 'SECURITY.VERSION.SELF_APPROVAL' });
    expect(
      await refusalOf(service.publish(as('stranger'), draft.id, body)),
    ).toMatchObject({ code: 'SECURITY.VERSION.OPERATOR_REQUIRED' });
    expect(db.rows('redirect_allowlist_version_publications')).toHaveLength(0);
    const closed = build(REFUSING_PLATFORM_OPERATORS);
    for (const work of [
      () => closed.service.draft(as('drafter'), content(1, [])),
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

  it('refuses stale, repeated and unknown publications; a replay applies once', async () => {
    const { db, service, approve } = build();
    const older = await service.draft(as('drafter'), content(1, []));
    const newer = await service.draft(as('drafter'), content(2, []));
    expect((await service.draft(as('drafter'), content(2, []))).id).toBe(
      newer.id,
    );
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
    jest.spyOn(db.client, '$transaction').mockImplementationOnce(() => {
      throw Object.assign(new Error('lost'), { code: 'P2002' });
    });
    expect(await refusalOf(approve(7, older.id))).toMatchObject({
      code: 'SECURITY.VERSION.STALE',
    });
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
