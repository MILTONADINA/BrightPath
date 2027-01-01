/**
 * Feature 33 FR-032 (brief b0101): the ending, the reviewed version, what is
 * read again in the writing transaction, and the empty list.
 */
import type { ConfigService } from '@nestjs/config';
import { GovernedFakeDb, refusalOf } from './governed-fake-db.spec-helper';
import type { PlatformOperatorPort } from './governed-record.helper';
import { RedirectAllowlistLifecycleService } from './redirect-allowlist-lifecycle.service';
import { PublishedRedirectVersions } from './redirect-allowlist-published.service';
import { RedirectAllowlistService } from './redirect-allowlist.service';

const OWN = 'https://portal.brightpath.example';
const A = 'https://a.example.org';
const B = 'https://b.example.org';
const intent = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const as = (personId: string) => ({ personId, sessionId: 'session-1' });
const later = () => new Date(Date.now() + 1000);
const saved = process.env.FRONTEND_URL;

function build() {
  const db = new GovernedFakeDb();
  const duties: Record<string, string[]> = {
    ada: ['draft', 'approve'],
    ben: ['draft', 'approve'],
  };
  const asks: unknown[] = [];
  const may = (duty: string) => (_f: string, person: string, tx?: unknown) => {
    asks.push(tx);
    return Promise.resolve(duties[person]?.includes(duty) ?? false);
  };
  const port: PlatformOperatorPort = {
    mayDraft: may('draft'),
    mayApprove: may('approve'),
  };
  const service = new RedirectAllowlistLifecycleService(db.client, port);
  const reader = new RedirectAllowlistService(
    db.client,
    new PublishedRedirectVersions(db.client),
    { get: () => OWN } as unknown as ConfigService,
  );
  const draft = (n: number, origins: string[], person = 'ada') =>
    service.draft(as(person), {
      intent_id: intent(n),
      reason: 'change',
      surface: 'portal',
      origins,
    });
  const approve = (n: number, id: string, base = 0, person = 'ben') =>
    service.publish(as(person), id, {
      intent_id: intent(n),
      reason: 'approved',
      base_version: base,
    });
  const end = (n: number, origin: string, person = 'ada', reason = 'gone') =>
    service.end(as(person), {
      intent_id: intent(n),
      reason,
      surface: 'portal',
      origin,
    });
  const allowed = (origin: string) =>
    reader.assertRedirectAllowed(`${origin}/x`, 'portal', later()).then(
      () => true,
      () => false,
    );
  const rows = (table: string) => db.rows(`redirect_allowlist_${table}`);
  const inForce = async (origins: string[]) =>
    approve(901, (await draft(900, origins)).id);
  return {
    db,
    duties,
    asks,
    service,
    draft,
    approve,
    end,
    allowed,
    rows,
    inForce,
  };
}

describe('feature 33 FR-032 return addresses', () => {
  beforeAll(() => (process.env.FRONTEND_URL = OWN));
  afterAll(() => {
    if (saved === undefined) delete process.env.FRONTEND_URL;
    else process.env.FRONTEND_URL = saved;
  });

  it.each(['ada', 'ben'])(
    'either operator (%s) ends an origin, refused from the next read on',
    async (person) => {
      const t = build();
      await t.inForce([A, B]);
      expect(await t.allowed(A)).toBe(true);
      await t.end(1, A, person);
      expect(await t.allowed(A)).toBe(false);
      expect(await t.allowed(B)).toBe(true);
      expect(await t.service.inForce(as('ada').personId, 'portal')).toEqual({
        available: true,
        origins: [B],
      });
      expect(t.db.rows('control_plane_audit_facts')).toHaveLength(3);
    },
  );

  it('a later publication admits it again; an older draft cannot', async () => {
    const t = build();
    await t.inForce([A, B]);
    const older = await t.draft(1, [A, B]);
    await t.end(2, A);
    expect(await refusalOf(t.approve(3, older.id, 1))).toMatchObject({
      code: 'SECURITY.VERSION.STALE',
      status: 409,
    });
    expect(await t.allowed(A)).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await t.approve(4, (await t.draft(5, [A])).id, 1);
    expect(await t.allowed(A)).toBe(true);
  });

  it('refuses to end an unlisted, already ended or own origin', async () => {
    const t = build();
    await t.inForce([A, OWN]);
    await t.end(1, A);
    for (const [n, origin] of [
      [2, A],
      [3, B],
      [4, OWN],
    ] as const) {
      expect(await refusalOf(t.end(n, origin))).toMatchObject({
        code: 'SECURITY.VERSION.INVALID',
      });
    }
    expect(t.rows('origin_endings')).toHaveLength(1);
  });

  it('publishes only the newest draft, and the version that was reviewed', async () => {
    const t = build();
    const first = await t.draft(1, [A]);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await t.draft(2, [B]);
    for (const work of [
      () => t.approve(3, first.id),
      () => t.approve(4, second.id, 7),
    ]) {
      expect(await refusalOf(work())).toMatchObject({
        code: 'SECURITY.VERSION.STALE',
        status: 409,
      });
    }
    expect((await t.approve(5, second.id)).version).toBe(1);
  });

  it('stores one intent per act: replayed for the same person and content only', async () => {
    const t = build();
    await t.inForce([A, B]);
    const ended = await t.end(1, A);
    expect((await t.end(1, A)).id).toBe(ended.id);
    for (const work of [
      () => t.end(1, A, 'ben'),
      () => t.end(1, A, 'ada', 'another reason'),
      () => t.end(1, B),
      () => t.draft(900, [A, B], 'ben'),
    ]) {
      expect(await refusalOf(work())).toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        status: 409,
      });
    }
    expect(t.rows('origin_endings')).toHaveLength(1);
  });

  const acts: Array<
    [string, (t: ReturnType<typeof build>) => Promise<unknown>]
  > = [
    ['draft', (t) => t.draft(1, [B])],
    [
      'publish',
      (t) => t.approve(2, t.rows('version_drafts')[1].id as string, 1),
    ],
    ['end', (t) => t.end(3, A)],
  ];

  it.each(acts)(
    'refuses %s with a proof that ran out during the wait: no row, a free key',
    async (_name, act) => {
      const t = build();
      await t.inForce([A]);
      await t.draft(20, [A]);
      const before = JSON.stringify(t.db.tables);
      t.db.elevated = false;
      await expect(act(t)).rejects.toMatchObject({
        code: 'SECURITY.STEP_UP.REQUIRED',
        provenNoEffect: true,
      });
      expect(JSON.stringify(t.db.tables)).toBe(before);
      t.db.elevated = true;
      await expect(act(t)).resolves.toBeDefined();
    },
  );

  it.each(acts)(
    'refuses %s for a grant ended while waiting, asked on the writing transaction',
    async (_name, act) => {
      const t = build();
      await t.inForce([A]);
      await t.draft(20, [A]);
      const before = JSON.stringify(t.db.tables);
      // The grant ends while the writer waits for the lock.
      jest.spyOn(t.db.client, '$executeRaw').mockImplementationOnce((() => {
        t.duties.ada = [];
        t.duties.ben = [];
        return Promise.resolve(0);
      }) as never);
      t.asks.length = 0;
      await expect(act(t)).rejects.toMatchObject({ provenNoEffect: true });
      expect(t.asks.length).toBeGreaterThan(0);
      expect(t.asks.at(-1)).toBeDefined();
      expect(JSON.stringify(t.db.tables)).toBe(before);
    },
  );

  it('with nothing admitted only the own origin passes', async () => {
    const t = build();
    expect(await t.allowed(OWN)).toBe(true);
    expect(await t.allowed(A)).toBe(false);
    await t.inForce([]);
    expect(await t.allowed(OWN)).toBe(true);
    await t.approve(2, (await t.draft(1, [A])).id, 1);
    expect(await t.allowed(OWN)).toBe(false);
    await t.end(3, A);
    expect(await t.allowed(OWN)).toBe(true);
    t.db.tables.redirect_allowlist_version_drafts = [];
    expect(await t.allowed(OWN)).toBe(false);
  });

  it.each(['production', 'staging', ''])(
    'admits local http in no runtime but development or test (%s)',
    async (runtime) => {
      const t = build();
      const previous = process.env.NODE_ENV;
      process.env.NODE_ENV = runtime;
      try {
        expect(
          await refusalOf(t.draft(1, ['http://localhost:8080'])),
        ).toMatchObject({ code: 'SECURITY.VERSION.INVALID' });
      } finally {
        process.env.NODE_ENV = previous;
      }
    },
  );

  it('refuses an address with a fragment', async () => {
    const t = build();
    expect(await refusalOf(t.draft(1, [`${A}#here`]))).toMatchObject({
      code: 'SECURITY.VERSION.INVALID',
    });
  });
});
