/**
 * Feature 24 LC-009 (J126) over real HTTP on the whole migration chain: from an
 * empty catalogue one operator drafts, another publishes, and a school reads
 * the version. Authority and the second factor are read again in the writing
 * transaction.
 */
import { randomUUID } from 'node:crypto';
import { variantsForInstitution } from '../settings/locale-policy.helper';
import { httpWorld, type HttpWorld } from './locale-policy-http.spec-helper';
import { LocalePolicyLifecycleModule } from './locale-policy-lifecycle.module';
import { PlatformOperatorVariantAuthority } from './locale-policy-control-authority.service';
import { CONTROL_PLANE_AUTHORITY } from './locale-policy-authority.ports';
import { LocalePolicyWriteFence } from './locale-policy-write-fence';

jest.setTimeout(600_000);

const BASE = '/platform/institution-schema-variants';

const body = () => ({
  intent_id: `intent-${randomUUID()}`,
  kind: 'curriculum',
  code: `C${randomUUID().slice(0, 8)}`,
  name: 'Example schema',
  version: '1',
  institution_types: ['PRIMARY'],
  availability: 'admitted',
  effective_from: '2026-01-01T00:00:00.000Z',
  reason: 'synthetic test record',
});

describe('J126 schema variants: whole way and the writing transaction', () => {
  let w: HttpWorld;
  /** Runs between the guard chain and the writing transaction's checks. */
  let meanwhile: () => Promise<unknown> = () => Promise.resolve();

  beforeAll(async () => {
    w = await httpWorld(LocalePolicyLifecycleModule, (b) =>
      b.overrideProvider(CONTROL_PLANE_AUTHORITY).useFactory({
        inject: [],
        factory: () => {
          // The real port; the hook fires after the pre-transaction read.
          const real = () =>
            new PlatformOperatorVariantAuthority(w.prisma, {} as never);
          const ask =
            (name: 'mayDraft' | 'mayApprove') =>
            async (...a: Parameters<ReturnType<typeof real>['mayDraft']>) => {
              const answer = await real()[name](...a);
              if (!a[2]) await meanwhile();
              return answer;
            };
          return { mayDraft: ask('mayDraft'), mayApprove: ask('mayApprove') };
        },
      }),
    );
  });
  afterAll(() => w?.stop());
  afterEach(() => (meanwhile = () => Promise.resolve()));

  const drafts = async () =>
    (await w.db.sql('SELECT id FROM institution_schema_variant_drafts')).length;
  const post = (path: string, payload: { intent_id: string }) =>
    w.http().post(path).set('Idempotency-Key', payload.intent_id).send(payload);

  it('[LC-010] the draft list marks only the newest draft of a line', async () => {
    w.as(await w.operator());
    const line = body();
    const old = await post(`${BASE}/drafts`, line).expect(201);
    const next = await post(`${BASE}/drafts`, {
      ...line,
      intent_id: `intent-${randomUUID()}`,
      reason: 'corrected',
    }).expect(201);
    const list = await w.http().get(`${BASE}/drafts?limit=100`).expect(200);
    const marked = new Map(
      (list.body.data as { id: string; is_newest: boolean }[]).map((d) => [
        d.id,
        d.is_newest,
      ]),
    );
    expect(marked.get(old.body.id)).toBe(false);
    expect(marked.get(next.body.id)).toBe(true);
  });

  it('[LC-009] empty catalogue: draft, another operator publishes, a school reads it', async () => {
    const drafter = await w.operator();
    const approver = await w.operator();
    w.as(drafter);
    const draft = await post(`${BASE}/drafts`, body()).expect(201);
    w.as(approver);
    const published = await post(`${BASE}/drafts/${draft.body.id}/publish`, {
      intent_id: `intent-${randomUUID()}`,
      decision_ref: 'DEC-TEST',
    }).expect(201);
    const { variants } = await variantsForInstitution(w.prisma, 'PRIMARY');
    expect(variants.map((v) => v.id)).toContain(published.body.variant_id);
  });

  it.each([
    ['a grant revoked', (id: string) => w.revoke(id), 403, 'NOT_AUTHORIZED'],
    ['a proof run out', (id: string) => w.unprove(id), 403, 'STEP_UP.REQUIRED'],
  ])(
    '[LC-009] %s after the guard chain refuses, with no row and a free key',
    async (_name, change, status, code) => {
      const drafter = await w.operator();
      w.as(drafter);
      const before = await drafts();
      meanwhile = () => change(drafter);
      const payload = body();
      const refused = await post(`${BASE}/drafts`, payload);
      expect(refused.status).toBe(status);
      expect(JSON.stringify(refused.body)).toContain(code);
      expect(await drafts()).toBe(before);
      const key = await w.db.sql(
        'SELECT key FROM idempotency_keys WHERE key LIKE $1',
        [`%${payload.intent_id}%`],
      );
      expect(key).toEqual([]);
    },
  );

  it('[LC-010] an older draft of a line is not published', async () => {
    const drafter = await w.operator();
    const approver = await w.operator();
    w.as(drafter);
    const first = body();
    const older = await post(`${BASE}/drafts`, first).expect(201);
    await post(`${BASE}/drafts`, {
      ...first,
      intent_id: `intent-${randomUUID()}`,
      name: 'Corrected name',
    }).expect(201);
    w.as(approver);
    const refused = await post(`${BASE}/drafts/${older.body.id}/publish`, {
      intent_id: `intent-${randomUUID()}`,
      decision_ref: 'DEC-TEST',
    }).expect(409);
    expect(JSON.stringify(refused.body)).toContain('STALE_BASE');
  });

  it('[LC-009] a stored answer passes the same live grant read', async () => {
    const drafter = await w.operator();
    w.as(drafter);
    const payload = body();
    await post(`${BASE}/drafts`, payload).expect(201);
    await w.revoke(drafter);
    await post(`${BASE}/drafts`, payload).expect(403);
  });

  it('[LC-009] the fence is the one the module provides', () => {
    expect(w.app.get(LocalePolicyWriteFence)).toBeInstanceOf(
      LocalePolicyWriteFence,
    );
  });
});
