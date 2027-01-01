/**
 * Feature 09 FR-024.e (J063): block, lift, report and one's own preference are
 * answered by the stored `communication.message.send` of the acting school,
 * over HTTP through the real routes, guards and replay interceptor. Only
 * authentication and the database are replaced.
 */
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { ActingSchoolCapabilities } from '../auth/role-grants/acting-school-capability.helper';
import {
  grantThroughDoor,
  rawReads,
} from '../auth/role-grants/grant-door.spec-helper';
import {
  grantWorld,
  moduleOver,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { idempotencyKeyStore } from '../common/testing/idempotency-key-store.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { CommPreferenceController } from './comm-preference.controller';
import { CommPreferenceService } from './comm-preference.service';
import { MessageReportController } from './message-report.controller';
import { MessageReportService } from './message-report.service';
import { COMM_CAPABILITY_GRANTS } from './outbox/comm-capability-grants';
import { StoredCommCapabilityGrants } from './outbox/comm-stored-grants';
import { UserBlockController } from './user-block.controller';
import { UserBlockService } from './user-block.service';

const SEND = 'communication.message.send';
const OTHER_PERSON = '30000000-0000-4000-8000-000000000009';
const TARGET = '30000000-0000-4000-8000-000000000003';
const GUARDIAN = '61000000-0000-4000-8000-000000000001';
const CONVERSATION = '70000000-0000-4000-8000-000000000001';
const MESSAGE = '71000000-0000-4000-8000-000000000001';

@Module({
  controllers: [
    UserBlockController,
    MessageReportController,
    CommPreferenceController,
  ],
  providers: [
    UserBlockService,
    MessageReportService,
    CommPreferenceService,
    ActingSchoolCapabilities,
    { provide: PrismaService, useValue: {} },
    { provide: COMM_CAPABILITY_GRANTS, useClass: StoredCommCapabilityGrants },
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
class Participant {}

const profile = (id: string): Row => ({
  id,
  tenant_id: TENANT,
  status: 'active',
  archived_at: null,
});

function world(): GrantWorld {
  const w = grantWorld({
    guardians: [{ id: GUARDIAN, tenant_id: TENANT, user_id: PERSON }],
    conversation_participants: [
      {
        id: randomUUID(),
        tenant_id: TENANT,
        conversation_id: CONVERSATION,
        user_id: PERSON,
        left_at: null,
        joined_at: new Date('2020-01-01'),
      },
    ],
    conversation_messages: [
      {
        id: MESSAGE,
        tenant_id: TENANT,
        conversation_id: CONVERSATION,
        sender_id: TARGET,
        content: 'text',
        created_at: new Date('2026-12-01'),
      },
    ],
  });
  w.rows('profiles').push(profile(TARGET));
  (w.db as Row).idempotency_keys = idempotencyKeyStore();
  return w;
}

const writes = (w: GrantWorld) =>
  [
    'comm_user_blocks',
    'comm_message_reports',
    'comm_preferences',
    'comm_mutation_intents',
  ].flatMap((name) => w.rows(name));

const blockBody = (intent_id: string = randomUUID()) => ({
  intent_id,
  blockee_id: TARGET,
});
const reportBody = () => ({
  intent_id: randomUUID(),
  conversation_id: CONVERSATION,
  message_id: MESSAGE,
  purpose: 'safeguarding',
  reason_code: 'harassment',
});
const preferenceBody = () => ({
  intent_id: randomUUID(),
  person_ref: GUARDIAN,
  purpose: 'guardian_messaging',
  channel: 'sms',
  state: 'opted_out',
});

describe('FR-024.e participant writes under the stored message grant (J063)', () => {
  const apps: INestApplication[] = [];
  const over = async (w: GrantWorld, user: Row = {}) => {
    w.db.$queryRaw = rawReads({});
    const app = await moduleOver(w, [Participant], {
      sessionId: 's-1',
      ...user,
    });
    apps.push(app);
    return request(app.getHttpServer());
  };
  const granted = async () => {
    const w = world();
    const id = await grantThroughDoor(w, SEND);
    const grant = w.rows('access_grants').find((row) => row.id === id) as Row;
    return { w, grant };
  };
  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  it('blocks, lifts, reports and sets a preference after the grant door', async () => {
    const { w } = await granted();
    const api = await over(w);
    const blocked = await api
      .post('/communication/user-blocks')
      .send(blockBody());
    expect(blocked.status).toBe(201);
    const lifted = await api
      .patch(`/communication/user-blocks/${blocked.body.id}`)
      .send({ intent_id: randomUUID(), base_version: 1 });
    expect(lifted.status).toBe(200);
    expect(lifted.body.state).toBe('lifted');
    const report = await api
      .post('/communication/message-reports')
      .send(reportBody());
    expect(report.status).toBe(201);
    const preference = await api
      .post('/communication/preferences')
      .send(preferenceBody());
    expect(preference.status).toBe(201);
    expect(preference.body.state).toBe('opted_out');
  });

  const all = async (w: GrantWorld, user: Row = {}) => {
    const api = await over(w, user);
    return [
      await api.post('/communication/user-blocks').send(blockBody()),
      await api.post('/communication/message-reports').send(reportBody()),
      await api.post('/communication/preferences').send(preferenceBody()),
      await api
        .patch(`/communication/user-blocks/${randomUUID()}`)
        .send({ intent_id: randomUUID(), base_version: 1 }),
    ];
  };

  it.each([
    ...refusals(SEND),
    [
      'a role label only',
      (w: GrantWorld) =>
        w.rows('user_roles').push({
          user_id: PERSON,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          role: 'teacher',
        }),
    ],
  ] as [string, (w: GrantWorld) => unknown][])(
    'refuses every write with %s and writes nothing',
    async (_name, arrange) => {
      const w = world();
      arrange(w);
      for (const res of await all(w)) expect(res.status).toBe(403);
      expect(writes(w)).toEqual([]);
    },
  );

  it('refuses a holder of staff roles at two schools, who acts in none', async () => {
    const { w } = await granted();
    w.grant({ role: 'teacher', organization_id: SIBLING });
    w.named(SEND, { organization_id: SIBLING });
    for (const res of await all(w)) expect(res.status).toBe(403);
    expect(writes(w)).toEqual([]);
  });

  it('refuses a support session that holds the grant', async () => {
    const { w } = await granted();
    for (const res of await all(w, {
      actorSub: OTHER_PERSON,
      impersonationSessionId: 'support-1',
    }))
      expect(res.status).toBe(403);
    expect(writes(w)).toEqual([]);
  });

  const ownBlock = (): Row => ({
    id: '72000000-0000-4000-8000-000000000001',
    tenant_id: TENANT,
    blocker_id: PERSON,
    blockee_id: TARGET,
    state: 'active',
    version: 1,
  });
  type Api = ReturnType<typeof request>;
  const liftBody = () => ({ intent_id: randomUUID(), base_version: 1 });
  const WRITES: [
    string,
    (intent: string) => object,
    (api: Api, body: object) => request.Test,
  ][] = [
    [
      'block',
      (intent_id) => blockBody(intent_id),
      (api, body) => api.post('/communication/user-blocks').send(body),
    ],
    [
      'lift',
      (intent_id) => ({ ...liftBody(), intent_id }),
      (api, body) =>
        api.patch(`/communication/user-blocks/${ownBlock().id}`).send(body),
    ],
    [
      'report',
      (intent_id) => ({ ...reportBody(), intent_id }),
      (api, body) => api.post('/communication/message-reports').send(body),
    ],
    [
      'preference',
      (intent_id) => ({ ...preferenceBody(), intent_id }),
      (api, body) => api.post('/communication/preferences').send(body),
    ],
  ];

  it.each(WRITES)(
    '%s writes nothing when the grant ends while the write waits',
    async (name, body, send) => {
      const { w, grant } = await granted();
      if (name === 'lift') w.rows('comm_user_blocks').push(ownBlock());
      const before = JSON.stringify(writes(w));
      w.db.$executeRaw = () => {
        w.revoke(grant);
        return Promise.resolve(1);
      };
      const res = await send(await over(w), body(randomUUID()));
      expect(res.status).toBe(403);
      expect(JSON.stringify(writes(w))).toBe(before);
    },
  );

  it.each(WRITES)(
    '%s refuses another person who repeats the intent',
    async (name, body, send) => {
      const { w } = await granted();
      if (name === 'lift') w.rows('comm_user_blocks').push(ownBlock());
      w.rows('profiles').push(profile(OTHER_PERSON));
      w.grant({ principal_id: OTHER_PERSON, role: 'teacher' });
      w.named(SEND, { principal_id: OTHER_PERSON });
      w.rows('conversation_participants').push({
        id: randomUUID(),
        tenant_id: TENANT,
        conversation_id: CONVERSATION,
        user_id: OTHER_PERSON,
        left_at: null,
        joined_at: new Date('2020-01-01'),
      });
      const sent = body(randomUUID());
      expect((await send(await over(w), sent)).status).toBeLessThan(300);
      const after = JSON.stringify(writes(w));
      const res = await send(await over(w, { sub: OTHER_PERSON }), sent);
      // A used intent conflicts; another's block is not found; a guardian
      // record is the caller's own.
      const refused = { block: 409, lift: 404, report: 409, preference: 403 };
      expect(res.status).toBe(refused[name as keyof typeof refused]);
      expect(JSON.stringify(writes(w))).toBe(after);
    },
  );

  it('answers a stored key only while the grant is live', async () => {
    const { w, grant } = await granted();
    const api = await over(w);
    const body = blockBody();
    const send = () =>
      api
        .post('/communication/user-blocks')
        .set('Idempotency-Key', body.intent_id)
        .send(body);
    const first = await send();
    expect(first.status).toBe(201);
    const repeated = await send();
    expect(repeated.status).toBe(201);
    expect(repeated.body).toEqual(first.body);
    w.revoke(grant);
    expect((await send()).status).toBe(403);
    expect(w.rows('comm_user_blocks')).toHaveLength(1);
  });

  it('frees the key of a refusal, so the same key runs once granted', async () => {
    const w = world();
    const api = await over(w);
    const body = blockBody();
    const send = () =>
      api
        .post('/communication/user-blocks')
        .set('Idempotency-Key', body.intent_id)
        .send(body);
    expect((await send()).status).toBe(403);
    w.named(SEND);
    expect((await send()).status).toBe(201);
  });
});
