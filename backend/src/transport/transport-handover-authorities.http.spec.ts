/**
 * Feature 38 FR-015 over the real TransportModule and guard chain: only the
 * database and authentication are replaced.
 */
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  PERSON,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { TransportModule } from './transport.module';

const CAPABILITY = 'transport.handover_authority.manage';
const STUDENT = '40000000-0000-4000-8000-000000000001';
const AWAY = '40000000-0000-4000-8000-000000000002';
const BASE = '/transport/handover-authorities';
const soon = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString();
const body = (overrides: object = {}) => ({
  intent_id: '50000000-0000-4000-8000-000000000001',
  student_id: STUDENT,
  recipient_ref: 'guardian-ref-1',
  valid_from: soon(1),
  valid_to: soon(30),
  verification_ref: 'office-file-7',
  reason: 'Named by the school',
  ...overrides,
});

/** The application-wide pipe of app-setup.ts. */
@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
class Validation {}

describe('FR-015 transport handover authorities', () => {
  let app: INestApplication;
  afterEach(() => app?.close());

  async function boot(
    arrange: (world: GrantWorld) => unknown,
    secondFactor = true,
    user: Record<string, unknown> = {},
  ) {
    const world = grantWorld({
      students: [
        { id: STUDENT, tenant_id: TENANT, organization_id: SCHOOL, deleted_at: null, first_name: 'Amani', middle_name: null, last_name: 'Otieno', admission_number: 'A-1', guardian_name: 'Not to be shown' }, // prettier-ignore
        { id: AWAY, tenant_id: TENANT, organization_id: SIBLING, deleted_at: null }, // prettier-ignore
      ],
    });
    world.db.$queryRaw = () =>
      Promise.resolve([
        secondFactor
          ? { factor_id: 'f', elevated_at: new Date(), principal_epoch: 0, has_verified_factor: true } // prettier-ignore
          : { factor_id: null, elevated_at: null, principal_epoch: null, has_verified_factor: true }, // prettier-ignore
      ]);
    arrange(world);
    app = await moduleOver(world, [TransportModule, Validation], {
      sessionId: 's-1',
      ...user,
    });
    return { world, http: request(app.getHttpServer()) };
  }
  const granted = (world: GrantWorld) => world.named(CAPABILITY);

  it('admits the named grant holder to issue, replay, list and revoke', async () => {
    const { world, http } = await boot(granted);
    const sent = body();
    const issued = await http.post(BASE).send(sent).expect(201);
    await http.post(BASE).send(sent).expect(201);
    expect(world.rows('transport_handover_authorities')).toHaveLength(1);
    expect(world.rows('transport_handover_authorities')[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      created_by: PERSON,
    });
    const page = await http.get(`${BASE}?student_id=${STUDENT}`).expect(200);
    expect(page.body.data).toHaveLength(1);
    const revoke = `${BASE}/${issued.body.id}/revocation`;
    const first = await http.post(revoke).send({ reason: 'Ended' }).expect(200);
    const again = await http.post(revoke).send({ reason: 'Ended' }).expect(200);
    expect(first.body.revoked_at).toEqual(expect.any(String));
    expect(again.body.revoked_at).toBeDefined();
    expect(world.rows('audit_logs').map((row) => row.action)).toEqual([
      'transport.handover_authority.issue',
      'transport.handover_authority.revoke',
    ]);
  });

  const LEARNERS = `${BASE}/learners`;

  it('FR-015.a lists only id, name and admission number of covered schools', async () => {
    const { http } = await boot(granted);
    const page = await http.get(LEARNERS).expect(200);
    expect(page.body).toEqual({
      pagination: 'LIVE_KEYSET',
      data: [
        { id: STUDENT, full_name: 'Amani Otieno', admission_number: 'A-1' },
      ],
      next_cursor: null,
    });
    await http.get(`${LEARNERS}?limit=101`).expect(400);
  });

  it.each(refusals(CAPABILITY))(
    'FR-015.a refuses the learner list: %s',
    async (_label, arrange) => {
      const { http } = await boot(arrange);
      await http.get(LEARNERS).expect(403);
    },
  );

  it('FR-015.a refuses the learner list in a support session', async () => {
    const { http } = await boot(granted, true, {
      actorSub: '30000000-0000-4000-8000-000000000009',
    });
    await http.get(LEARNERS).expect(403);
    await http.post(BASE).send(body()).expect(403);
  });

  it.each(refusals(CAPABILITY))('refuses %s', async (_label, arrange) => {
    const { world, http } = await boot(arrange);
    await http.post(BASE).send(body()).expect(403);
    await http.get(`${BASE}?student_id=${STUDENT}`).expect(403);
    expect(world.rows('transport_handover_authorities')).toHaveLength(0);
  });

  it('refuses the holder without a proven second factor', async () => {
    const { world, http } = await boot(granted, false);
    await http.post(BASE).send(body()).expect(403);
    expect(world.rows('transport_handover_authorities')).toHaveLength(0);
  });

  it('answers 404 for a learner of a school the grant does not cover', async () => {
    const { http } = await boot(granted);
    await http
      .post(BASE)
      .send(body({ student_id: AWAY }))
      .expect(404);
  });

  it('refuses a reused intent, an overlap, a backdated and an unbounded window', async () => {
    const { world, http } = await boot(granted);
    await http.post(BASE).send(body()).expect(201);
    const other = '50000000-0000-4000-8000-000000000002';
    await http
      .post(BASE)
      .send(body({ recipient_ref: 'x' }))
      .expect(409);
    await http
      .post(BASE)
      .send(body({ intent_id: other }))
      .expect(409);
    for (const window of [
      { valid_from: soon(-1) },
      { valid_to: soon(500) },
      { valid_to: soon(0) },
    ])
      await http
        .post(BASE)
        .send(body({ intent_id: other, recipient_ref: 'y', ...window }))
        .expect(400);
    await http.get(`${BASE}?student_id=${STUDENT}&limit=101`).expect(400);
    expect(world.rows('transport_handover_authorities')).toHaveLength(1);
  });
});
