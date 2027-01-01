/**
 * Feature 24 JP-1 to JP-4 (J127) over real HTTP on the whole migration chain,
 * with a signed operator roster: one operator drafts, another publishes, and
 * the rights-intake reader obeys the profile. Every refusal writes nothing.
 */
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { OPERATOR_ROSTER_SOURCE } from '../auth/role-grants/authority-source.ports';
import {
  INSTALLED_TARGET,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import { resolveJurisdiction } from '../settings/locale-policy.helper';
import { httpWorld, type HttpWorld } from './locale-policy-http.spec-helper';
import { LocalePolicyLifecycleModule } from './locale-policy-lifecycle.module';
import {
  JURISDICTION_DRAFT_DUTY as DRAFT,
  JURISDICTION_PUBLISH_DUTY as PUBLISH,
} from './locale-policy-control-authority.service';
import { LocalePolicyWriteFence } from './locale-policy-write-fence';

jest.setTimeout(600_000);

type Tx = Prisma.TransactionClient;

const BASE = '/platform/jurisdiction-profiles';
const HOUR = 3_600_000;

describe('J127 jurisdiction profiles over HTTP', () => {
  let w: HttpWorld;
  const people: Record<string, string> = {};
  let tenantId = '';
  /** Runs inside the writing transaction, before it reads anything again. */
  type Change = (tx: Tx) => Promise<unknown>;
  const nothing: Change = () => Promise.resolve();
  let meanwhile = nothing;
  let roster: ReturnType<typeof rosterFixture>['current'];

  beforeAll(async () => {
    const source = { current: () => roster() };
    w = await httpWorld(LocalePolicyLifecycleModule, (b) =>
      b
        .overrideProvider(OPERATOR_ROSTER_SOURCE)
        .useValue(source)
        .overrideProvider(LocalePolicyWriteFence)
        .useFactory({
          factory: () => {
            const real = new LocalePolicyWriteFence();
            return {
              hold: async (...a: Parameters<typeof real.hold>) => {
                await meanwhile(a[0]);
                return real.hold(...a);
              },
            };
          },
        }),
    );
    for (const who of ['drafter', 'publisher', 'both', 'label', 'unnamed'])
      people[who] = await w.operator();
    // On the roster with no stored grant: the label alone.
    await w.db.sql('DELETE FROM public.access_grants WHERE principal_id = $1', [
      people.label,
    ]);
    const duties: Record<string, string[]> = {
      drafter: [DRAFT],
      publisher: [PUBLISH],
      both: [DRAFT, PUBLISH],
      label: [DRAFT, PUBLISH],
    };
    const now = Date.now();
    const fixture = rosterFixture({
      target: INSTALLED_TARGET,
      issuedAt: new Date(now - 60_000),
      expiresAt: new Date(now + HOUR),
      rawEntries: Object.entries(duties).map(([who, capabilities]) => ({
        person_id: people[who],
        capabilities,
        effective_from: new Date(now - 60_000).toISOString(),
        expires_at: new Date(now + HOUR).toISOString(),
        revoked: false,
      })),
    });
    roster = fixture.current;
    const { tenantId: seeded } = await w.db.seedSchool(randomUUID());
    tenantId = seeded;
    await recordMark();
  });
  afterAll(() => w?.stop());
  afterEach(() => (meanwhile = nothing));

  /** What the installation records when a process starts (FR-099). */
  async function recordMark() {
    const { OperatorRosterInstallation } =
      await import('../auth/role-grants/operator-roster-installation.service');
    await w.app.get(OperatorRosterInstallation).onApplicationBootstrap();
  }

  const body = (over: Record<string, unknown> = {}) => ({
    intent_id: `intent-${randomUUID()}`,
    tenant_id: tenantId,
    country_code: 'ZZ',
    matrix_version: `test-${randomUUID().slice(0, 8)}`,
    rights_deadline_policy_ref: 'test-matrix#rights',
    retention_policy_ref: 'test-matrix#retention',
    effective_from: '2026-01-01T00:00:00.000Z',
    reason: 'synthetic test record',
    supplied_by: 'synthetic counsel',
    ...over,
  });
  const approval = () => ({
    intent_id: `intent-${randomUUID()}`,
    tenant_id: tenantId,
    decision_ref: 'DEC-TEST',
  });
  const post = (path: string, payload: { intent_id: string }) =>
    w.http().post(path).set('Idempotency-Key', payload.intent_id).send(payload);
  const count = async () =>
    (await w.db.sql('SELECT id FROM jurisdiction_profile_drafts')).length;
  const key = (intentId: string) =>
    w.db.sql('SELECT key FROM idempotency_keys WHERE key LIKE $1', [
      `%${intentId}%`,
    ]);

  it('[JP-1] nothing published: pick a tenant, draft, another publishes, intake obeys', async () => {
    expect(await resolveJurisdiction(w.prisma, tenantId)).toBeNull();
    w.as(people.drafter);
    const tenants = await w.http().get(`${BASE}/tenants?limit=100`).expect(200);
    expect(tenants.body.data.map((t: { id: string }) => t.id)).toContain(
      tenantId,
    );
    const payload = body({ matrix_version: 'way-1' });
    const draft = await post(`${BASE}/drafts`, payload).expect(201);
    expect(draft.body.supplied_by).toBe('synthetic counsel');
    w.as(people.publisher);
    await post(`${BASE}/drafts/${draft.body.id}/publish`, approval()).expect(
      201,
    );
    expect(
      (await resolveJurisdiction(w.prisma, tenantId))?.matrix_version,
    ).toBe('way-1');
  });

  it.each(['label', 'unnamed'])(
    '[JP-2] %s cannot draft, publish or list',
    async (who) => {
      w.as(people[who]);
      await post(`${BASE}/drafts`, body()).expect(403);
      await post(`${BASE}/drafts/${randomUUID()}/publish`, approval()).expect(
        403,
      );
      await w.http().get(`${BASE}/tenants`).expect(403);
      await w.http().get(`${BASE}/drafts?tenant_id=${tenantId}`).expect(403);
    },
  );

  it('[JP-2] the two duties are apart, and a school or support session is refused', async () => {
    w.as(people.publisher);
    await post(`${BASE}/drafts`, body()).expect(403);
    w.as(people.drafter);
    await post(`${BASE}/drafts/${randomUUID()}/publish`, approval()).expect(
      403,
    );
    w.as(people.drafter, { tenant_id: tenantId });
    await post(`${BASE}/drafts`, body()).expect(403);
    w.as(people.drafter, {
      actorSub: people.both,
      impersonationSessionId: randomUUID(),
    });
    await post(`${BASE}/drafts`, body()).expect(403);
  });

  it('[JP-2] the same person in both halves is refused', async () => {
    w.as(people.both);
    const draft = await post(`${BASE}/drafts`, body()).expect(201);
    const refused = await post(
      `${BASE}/drafts/${draft.body.id}/publish`,
      approval(),
    ).expect(403);
    expect(JSON.stringify(refused.body)).toContain('SAME_OPERATOR');
  });

  it.each([
    [
      'a grant revoked',
      'NOT_AUTHORIZED',
      (tx: Tx, id: string) =>
        tx.$executeRaw`UPDATE public.access_grants SET status = 'REVOKED' WHERE principal_id = ${id}::uuid`,
    ],
    [
      'a proof run out',
      'STEP_UP.REQUIRED',
      (tx: Tx, id: string) =>
        tx.$executeRaw`UPDATE public.auth_mfa_elevations SET revoked_at = clock_timestamp() WHERE subject_user_id = ${id}::uuid`,
    ],
  ])(
    '[LC-009] %s during the wait refuses with no row and a free key',
    async (_name, code, change) => {
      w.as(people.drafter);
      const before = await count();
      meanwhile = (tx) => change(tx, people.drafter);
      const payload = body();
      const refused = await post(`${BASE}/drafts`, payload).expect(403);
      expect(JSON.stringify(refused.body)).toContain(code);
      expect(await count()).toBe(before);
      expect(await key(payload.intent_id)).toEqual([]);
    },
  );

  it('[LC-009] a stored answer passes the same live duty read', async () => {
    const other = (await w.db.seedSchool(randomUUID())).tenantId;
    const payload = body({ tenant_id: other });
    w.as(people.drafter);
    await post(`${BASE}/drafts`, payload).expect(201);
    await w.revoke(people.drafter);
    await post(`${BASE}/drafts`, payload).expect(403);
  });

  it('[LC-010] the draft list marks only the newest draft', async () => {
    w.as(people.both);
    const old = await post(`${BASE}/drafts`, body()).expect(201);
    const next = await post(`${BASE}/drafts`, body()).expect(201);
    const list = await w
      .http()
      .get(`${BASE}/drafts?tenant_id=${tenantId}&limit=100`)
      .expect(200);
    const marks = Object.fromEntries(
      (list.body.data as { id: string; is_newest: boolean }[]).map((d) => [
        d.id,
        d.is_newest,
      ]),
    );
    expect(marks[old.body.id]).toBe(false);
    expect(marks[next.body.id]).toBe(true);
  });
});
