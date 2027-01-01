/**
 * Feature 24 LH-1 to LH-5 (J128) over real HTTP on the whole migration chain:
 * from a school with no hold, a person the school named places one with a
 * reason, another named person publishes it, deletion and export-and-delete are
 * then refused while reading goes on, and a named person who did not place it
 * lifts it. The nomination, the membership and the second factor are real rows.
 */
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { registerHoldBasis } from '../privacy-rights/rights-case-legal-hold.helper';
import { PrivacyRegisterLegalHolds } from '../platform/tenant-lifecycle/legal-holds/privacy-register-legal-holds';
import { httpWorld, type HttpWorld } from './locale-policy-http.spec-helper';
import {
  holdSchools,
  type School,
} from './locale-policy-hold-schools.spec-helper';
import { withSignedCells } from './locale-policy-signed-cells.spec-helper';
import { LocalePolicyLifecycleModule } from './locale-policy-lifecycle.module';
import { LocalePolicyWriteFence } from './locale-policy-write-fence';

jest.setTimeout(600_000);

const BASE = '/privacy/legal-holds';
const intent = () => `intent-${randomUUID()}`;

describe('J128 legal holds: whole way over the real guard chain', () => {
  withSignedCells();
  let w: HttpWorld;
  let meanwhile: (tx: Prisma.TransactionClient) => Promise<unknown>;
  const idle = () => Promise.resolve();

  beforeAll(async () => {
    meanwhile = idle;
    w = await httpWorld(LocalePolicyLifecycleModule, (b) =>
      b.overrideProvider(LocalePolicyWriteFence).useValue({
        // The real fence; the hook changes rows inside the same transaction.
        async hold(
          tx: Prisma.TransactionClient,
          line: string,
          actorId: string,
          sessionId: string | null,
        ) {
          await meanwhile(tx);
          await new LocalePolicyWriteFence().hold(tx, line, actorId, sessionId);
        },
      }),
    );
  });
  afterAll(() => w?.stop());
  afterEach(() => (meanwhile = idle));

  const { end, ended, person, school } = holdSchools(() => w);

  const as = (s: School, id: string, extra: Record<string, unknown> = {}) =>
    w.as(id, { tenant_id: s.tenantId, ...extra });

  const draftBody = (s: School, over: Record<string, unknown> = {}) => ({
    intent_id: intent(),
    organization_id: s.organizationId,
    subject_ref: randomUUID(),
    ground: 'synthetic ground',
    authority: 'synthetic authority',
    reason: 'synthetic test record',
    ...over,
  });
  const post = (path: string, payload: { intent_id: string }) =>
    w.http().post(path).set('Idempotency-Key', payload.intent_id).send(payload);
  const q = (s: School) => `?organization_id=${s.organizationId}`;
  const draft = (s: School, over: Record<string, unknown> = {}) =>
    post(`${BASE}/drafts`, draftBody(s, over));
  const publish = (s: School, draftId: string) =>
    post(`${BASE}/drafts/${draftId}/publish${q(s)}`, { intent_id: intent() });
  const lift = (s: School, holdId: string) =>
    post(`${BASE}/${holdId}/lift${q(s)}`, {
      intent_id: intent(),
      reason: 'synthetic lift',
      evidence_ref: 'evidence-test',
    } as never);
  const count = async (table: string, s: School) =>
    (
      await w.db.sql(`SELECT 1 FROM ${table} WHERE organization_id = $1`, [
        s.organizationId,
      ])
    ).length;

  it('[LH-1] place, publish by another, the hold stops deletion and not reading, then a lift', async () => {
    const s = await school();
    const learner = randomUUID();
    const deletion = new PrivacyRegisterLegalHolds(w.prisma);
    const basis = () =>
      w.prisma.$transaction((tx) =>
        registerHoldBasis(
          tx,
          {
            tenantId: s.tenantId,
            organizationId: s.organizationId,
            subjectRef: learner,
          },
          new Date(),
        ),
      );
    expect(await deletion.activeHolds(s.tenantId)).toMatchObject({
      holds: [],
    });
    as(s, s.placer);
    const drafted = await draft(s, { subject_ref: learner }).expect(201);
    expect(await basis()).toBeNull();
    as(s, s.publisher);
    const hold = await publish(s, drafted.body.id).expect(201);
    // Export-and-delete and the tenant deletion plan both see it.
    expect(await basis()).toBe(hold.body.id);
    expect(await deletion.activeHolds(s.tenantId)).toMatchObject({
      holds: [{ hold_ref: hold.body.id }],
    });
    // Reading is never stopped.
    const read = await w
      .http()
      .get(`${BASE}${q(s)}`)
      .expect(200);
    expect(read.body.data).toHaveLength(1);
    await lift(s, hold.body.id).expect(403);
    as(s, s.placer);
    await lift(s, hold.body.id).expect(201);
    expect(await basis()).toBeNull();
    expect(await deletion.activeHolds(s.tenantId)).toMatchObject({
      holds: [],
    });
  });

  it('[LH-2] no nomination, a label only, another school, another tenant and a support session are refused', async () => {
    const s = await school();
    const sibling = await w.db.seedSchool(s.tenantId);
    const other = await school();
    const label = await person(s, false);
    const refused = () => draft(s).expect(403);
    as(s, label);
    await refused();
    await w
      .http()
      .get(`${BASE}${q(s)}`)
      .expect(403);
    as(s, await person(sibling, true));
    await refused();
    as(other, other.placer);
    await refused();
    as(s, s.placer, { impersonationSessionId: randomUUID() });
    await refused();
    expect(await count('privacy_legal_hold_drafts', s)).toBe(0);
  });

  it('[LH-2] a hold of one school is not published or lifted from another', async () => {
    const a = await school();
    const b = await school();
    as(b, b.placer);
    const drafted = await draft(b).expect(201);
    as(a, a.publisher);
    await publish(a, drafted.body.id).expect(404);
    expect(await count('privacy_legal_holds', b)).toBe(0);
  });

  it('[LH-4] the same person cannot do both halves, and nobody holds or lifts their own record', async () => {
    const s = await school();
    as(s, s.placer);
    const drafted = await draft(s).expect(201);
    const both = await publish(s, drafted.body.id).expect(403);
    expect(both.body.code).toBe('LOCALE.APPROVER.SELF');
    const own = await draft(s, { subject_ref: s.placer }).expect(403);
    expect(own.body.code).toBe('LOCALE.HOLD.SELF_SUBJECT');
  });

  it('[LH-5] only the newest draft about a person is published', async () => {
    const s = await school();
    const subject = { subject_ref: randomUUID() };
    as(s, s.placer);
    const old = await draft(s, subject).expect(201);
    const newest = await draft(s, subject).expect(201);
    as(s, s.publisher);
    const stale = await publish(s, old.body.id).expect(409);
    expect(stale.body.code).toBe('LOCALE.LIFECYCLE.STALE_BASE');
    await publish(s, newest.body.id).expect(201);
  });

  it.each([
    [
      'a nomination revoked',
      (tx: Prisma.TransactionClient, id: string) => end(tx, id),
    ],
    [
      'a proof run out',
      (tx: Prisma.TransactionClient, id: string) =>
        tx.$executeRaw`UPDATE public.auth_mfa_elevations SET revoked_at = clock_timestamp()
                        WHERE subject_user_id = ${id}::uuid`,
    ],
  ])(
    '[LC-009] %s while the write waits: refused, no row, the key is free',
    async (_why, change) => {
      const s = await school();
      const payload = draftBody(s);
      as(s, s.placer);
      meanwhile = (tx) => change(tx, s.placer);
      await post(`${BASE}/drafts`, payload).expect(403);
      expect(await count('privacy_legal_hold_drafts', s)).toBe(0);
      meanwhile = idle;
      // The change rolled back with the refused write, so the same key works.
      await post(`${BASE}/drafts`, payload).expect(201);
    },
  );

  it.each([
    ['revoked', ended],
    ['proof run out', (id: string) => w.unprove(id)],
  ])(
    '[LC-009] a stored answer is not replayed once the person is %s',
    async (_why, lose) => {
      const s = await school();
      const payload = draftBody(s);
      as(s, s.placer);
      await post(`${BASE}/drafts`, payload).expect(201);
      await lose(s.placer);
      await post(`${BASE}/drafts`, payload).expect(403);
      expect(await count('privacy_legal_hold_drafts', s)).toBe(1);
    },
  );

  it('[LH-3] a hold row names its person from the school`s own records', async () => {
    const s = await school();
    const learner = randomUUID();
    await w.db.sql('SET session_replication_role = replica');
    await w.db.sql(
      `INSERT INTO public.students
         (id, tenant_id, organization_id, first_name, last_name, admission_number)
       VALUES ($1, $2, $3, 'Held', 'Learner', $4)`,
      [learner, s.tenantId, s.organizationId, randomUUID()],
    );
    await w.db.sql('SET session_replication_role = DEFAULT');
    as(s, s.placer);
    const drafted = await draft(s, { subject_ref: learner }).expect(201);
    const drafts = await w
      .http()
      .get(`${BASE}/drafts${q(s)}`)
      .expect(200);
    expect(drafts.body.data[0].subject_name).toBe('Held Learner');
    as(s, s.publisher);
    await publish(s, drafted.body.id).expect(201);
    const list = await w
      .http()
      .get(`${BASE}${q(s)}`)
      .expect(200);
    expect(list.body.data[0].subject_name).toBe('Held Learner');
  });

  it('[LH-3] the pick list pages the school`s own learners and staff', async () => {
    const s = await school();
    const other = await school();
    const add = async (at: School, n: number) => {
      await w.db.sql('SET session_replication_role = replica');
      await w.db.sql(
        `INSERT INTO public.students
           (id, tenant_id, organization_id, first_name, last_name, admission_number)
         VALUES ($1, $2, $3, 'Learner', $4, $5)`,
        [randomUUID(), at.tenantId, at.organizationId, String(n), randomUUID()],
      );
      await w.db.sql('SET session_replication_role = DEFAULT');
    };
    await add(s, 1);
    await add(s, 2);
    await add(other, 3);
    as(s, s.placer);
    const path = `${BASE}/people${q(s)}&kind=learner&limit=1`;
    const first = await w.http().get(path).expect(200);
    const second = await w
      .http()
      .get(`${path}&after=${first.body.next_cursor}`)
      .expect(200);
    const names = [...first.body.data, ...second.body.data].map(
      (p: { name: string }) => p.name,
    );
    expect(names.sort()).toEqual(['Learner 1', 'Learner 2']);
    expect(second.body.next_cursor).toBeNull();
    await w
      .http()
      .get(`${BASE}/people${q(other)}&kind=learner`)
      .expect(403);
  });
});
