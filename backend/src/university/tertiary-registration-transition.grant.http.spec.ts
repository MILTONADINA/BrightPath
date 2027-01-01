/**
 * J071 FR-026: add, drop, swap, withdraw and correct are admitted by their own
 * stored grant at the offering's school, read again after the lock. A role
 * label admits nobody. Real module and RolesGuard over an in-memory Prisma.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  bootstrap,
  grantRow,
  LEARNER,
  OFF_A,
  OFF_B,
  OTHER_SCHOOL,
  PERSON,
  SCHOOL,
  SECOND,
  TENANT,
  YEAR,
  type world,
} from './university-registration-grant-world.spec-helper';
import type { Row } from './university-tertiary-prisma.spec-helper';

const OTHER_TENANT = 'f0000000-0000-4000-8000-00000000000f';
const KINDS = ['add', 'drop', 'swap', 'withdraw', 'correct'] as const;
type Kind = (typeof KINDS)[number];
const capabilityOf = (kind: Kind) =>
  `TERTIARY_REGISTRATION_${kind.toUpperCase()}`;

let app: INestApplication;
let w: ReturnType<typeof world>;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
afterEach(() => app?.close());

const kindGrant = (kind: Kind, over: Row = {}) =>
  grantRow({ id: 'grant-k', operations: [capabilityOf(kind)], ...over });

/** The learner first holds one seat, unless the transition is the add. */
async function start(
  kind: Kind,
  session: Parameters<typeof world>[0] = { proven: true },
  user: object = {},
) {
  ({ app, w } = await bootstrap(session, user));
  if (kind === 'add') return;
  const leaf = { tenant_id: TENANT, organization_id: SCHOOL };
  const term = { student_id: LEARNER, academic_year_id: YEAR, semester: 1 };
  w.tables.tertiary_registration_aggregates.push({
    id: 'agg-seed',
    ...leaf,
    ...term,
    intent_id: 'seed',
    base_version: 0,
    status: 'committed',
    created_by: SECOND,
  });
  w.tables.tertiary_course_reservations.push({
    id: 'seat-seed',
    ...leaf,
    student_id: LEARNER,
    offering_id: OFF_A,
    aggregate_id: 'agg-seed',
    outcome: 'reserved',
    created_at: new Date('2026-01-01T00:00:00Z'),
  });
  w.tables.course_offerings[0].current_enrollment = 1;
}

const seat = (id: string) =>
  w.tables.course_offerings.find((o) => o.id === id)?.current_enrollment ?? 0;

const send = (kind: Kind, over: Row = {}) => {
  const moves = kind === 'swap' || kind === 'correct';
  const acted = kind === 'add' || moves ? OFF_B : OFF_A;
  return request(app.getHttpServer())
    .post(`/tertiary/registrations/${kind}`)
    .send({
      intent_id: 'intent-k',
      student_id: LEARNER,
      academic_year_id: YEAR,
      semester: 1,
      base_version: kind === 'add' ? 0 : 1,
      offering_id: moves ? OFF_A : acted,
      ...(moves ? { target_offering_id: OFF_B } : {}),
      capacity_version: seat(acted),
      ...over,
    });
};
const transitions = () => w.tables.tertiary_registration_transitions.length;
const revoke = () =>
  w.revocations.rows.push({
    tenant_id: w.tables.students[0].tenant_id,
    grant_id: 'grant-k',
  });

describe.each(KINDS)('J071 %s by its own stored grant', (kind) => {
  it('a holder with no role label applies it, once per intent', async () => {
    await start(kind);
    w.grants.rows.push(kindGrant(kind));
    const body = {
      capacity_version: seat(
        kind === 'add' || kind === 'swap' || kind === 'correct' ? OFF_B : OFF_A,
      ),
    };
    await send(kind, body).expect(200);
    const again = await send(kind, body).expect(200);
    expect(JSON.stringify(again.body)).toContain('replayed');
    expect(transitions()).toBe(1);
  });

  it.each(['admin', 'registrar'])(
    'the %s label with no grant admits nobody',
    async (role) => {
      await start(kind, { proven: true, roles: [role] });
      await send(kind).expect(403);
      expect(transitions()).toBe(0);
    },
  );

  it('the submit grant alone does not admit it', async () => {
    await start(kind);
    w.grants.rows.push(grantRow());
    await send(kind).expect(403);
    expect(transitions()).toBe(0);
  });

  it.each([
    ['another school', { organization_id: OTHER_SCHOOL }],
    ['another tenant', { tenant_id: OTHER_TENANT }],
  ])('a grant of %s admits nobody here', async (_name, over) => {
    await start(kind);
    w.grants.rows.push(kindGrant(kind, over));
    const response = await send(kind);
    expect([403, 404]).toContain(response.status);
    expect(transitions()).toBe(0);
  });

  it('refuses a support session', async () => {
    await start(kind, { proven: true }, { actorSub: SECOND });
    w.grants.rows.push(kindGrant(kind));
    w.grants.rows.push(grantRow({ id: 'grant-seed-2' }));
    await send(kind).expect(403);
    expect(transitions()).toBe(0);
  });

  it('asks for step-up without a proven second factor', async () => {
    await start(kind, { proven: false });
    w.grants.rows.push(kindGrant(kind));
    const response = await send(kind).expect(403);
    expect(JSON.stringify(response.body)).toContain('STEP_UP');
    expect(transitions()).toBe(0);
  });

  it('a grant ended while the lock is waited for refuses with no row', async () => {
    await start(kind);
    w.grants.rows.push(kindGrant(kind));
    w.live.onLock = revoke;
    await send(kind).expect(403);
    expect(transitions()).toBe(0);
  });

  it('a second factor that ran out during the wait leaves the intent free', async () => {
    await start(kind);
    w.grants.rows.push(kindGrant(kind));
    w.live.onLock = () => {
      w.live.proven = false;
    };
    await send(kind).expect(403);
    expect(transitions()).toBe(0);
    w.live.onLock = () => {};
    w.live.proven = true;
    await send(kind).expect(200);
  });

  it('a stored answer needs the grant, its own author and the same content', async () => {
    await start(kind);
    w.grants.rows.push(
      kindGrant(kind),
      kindGrant(kind, { id: 'grant-k2', principal_id: SECOND }),
    );
    const body = {
      capacity_version: seat(
        kind === 'add' || kind === 'swap' || kind === 'correct' ? OFF_B : OFF_A,
      ),
    };
    await send(kind, body).expect(200);
    await send(kind, { ...body, semester: 2 }).expect(409);
    w.actor = SECOND;
    await send(kind, body).expect(409);
    w.actor = PERSON;
    revoke();
    await send(kind, body).expect(403);
    expect(transitions()).toBe(1);
  });

  it('a holder who is the learner never acts on their own record', async () => {
    await start(kind);
    w.grants.rows.push(kindGrant(kind));
    w.tables.students[0].profile_id = PERSON;
    const response = await send(kind).expect(403);
    expect(JSON.stringify(response.body)).toContain('OWN_RECORD');
    expect(transitions()).toBe(0);
  });
});
