/**
 * Feature 38 FR-015 over the real TransportModule and guard chain: only the
 * database and authentication are replaced.
 */
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import type { Prisma } from '@prisma/client';
import * as rules from '../auth/role-grants/role-grant-rules.helper';
import { SessionSecondFactorModule } from '../auth/role-grants/session-second-factor';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
} from '../common/api-replay/api-replay-window.config';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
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
  imports: [SessionSecondFactorModule],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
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
  afterEach(() => {
    jest.restoreAllMocks();
    return app?.close();
  });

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
    const keys = world.rows('idempotency_keys');
    const store = world.db.idempotency_keys;
    if (!store) throw new Error('Missing idempotency table');
    Object.assign(store, {
      deleteMany: async ({
        where,
      }: {
        where: { key: string; tenant_id: string; response: { equals: object } };
      }) => {
        const index = keys.findIndex(
          (row) =>
            row.key === where.key &&
            row.tenant_id === where.tenant_id &&
            JSON.stringify(row.response) ===
              JSON.stringify(where.response.equals),
        );
        if (index < 0) return { count: 0 };
        keys.splice(index, 1);
        return { count: 1 };
      },
    });
    world.db.$queryRaw = (sql: { text?: string }) =>
      sql.text?.includes('transaction_isolation')
        ? Promise.resolve([
            { epoch_ms: Date.now(), isolation: 'read committed' },
          ])
        : Promise.resolve([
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

  it('releases the key if the grant ends under the lock, including before replay and revoke', async () => {
    const { world, http } = await boot(granted);
    const sent = body();
    jest.replaceProperty(process, 'env', {
      ...process.env,
      [API_REPLAY_WINDOW_ENV]: String(86_400_000),
      [API_REPLAY_RETENTION_ENV]: String(172_800_000),
    });
    const issue = () =>
      http.post(BASE).set('Idempotency-Key', sent.intent_id).send(sent);
    const lock = jest.spyOn(rules, 'lockSchoolGrants');
    const end = () =>
      lock.mockImplementationOnce(async (tx, tenant, school) => {
        expect(tx).toBe(world.db);
        expect([tenant, school]).toEqual([TENANT, SCHOOL]);
        if (!('access_grants' in tx)) throw new Error('missing transaction');
        const grants =
          tx.access_grants as Prisma.TransactionClient['access_grants'];
        await grants.updateMany({
          where: {
            tenant_id: tenant,
            organization_id: school,
            principal_id: PERSON,
            role: null,
          },
          data: { effective_to: new Date(0) },
        });
      });
    end();
    await issue().expect(403);
    expect(world.rows('transport_handover_authorities')).toHaveLength(0);
    expect(world.rows('audit_logs')).toHaveLength(0);
    expect(world.rows('idempotency_keys')).toHaveLength(0);
    granted(world);
    const issued = await issue().expect(201);
    expect(world.rows('idempotency_keys')).toHaveLength(1);
    end();
    await http.post(BASE).send(sent).expect(403);
    await issue().expect(403);
    granted(world);
    end();
    const revoke = () =>
      http
        .post(`${BASE}/${issued.body.id}/revocation`)
        .set('Idempotency-Key', 'idem-0002')
        .send({ reason: 'Ended' });
    await revoke().expect(403);
    expect(
      world.rows('transport_handover_authorities')[0].revoked_at,
    ).toBeFalsy();
    expect(world.rows('audit_logs')).toHaveLength(1);
    granted(world);
    await revoke().expect(200);
  });

  it('refuses a role label alone', async () => {
    const { http } = await boot((world) => {
      world.rows('access_grants').length = 0;
      world.rows('user_roles').push({
        user_id: PERSON,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        role: 'school_administrator',
      });
    });
    await http.post(BASE).send(body()).expect(403);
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
