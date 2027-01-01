/**
 * Feature 09 FR-024.f (J063): starting a conversation and sending in it are
 * answered by the stored `communication.message.send` of the acting school,
 * over HTTP through the real routes, guards and replay interceptor. Only
 * authentication and the database are replaced.
 */
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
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
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SessionSecondFactorModule } from '../auth/role-grants/session-second-factor';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { idempotencyKeyStore } from '../common/testing/idempotency-key-store.spec-helper';
import { RealTimeMessagesModule } from './messages.module';

const SEND = 'communication.message.send';
const OTHER = '30000000-0000-4000-8000-000000000003';

@Module({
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
class App {}

const profile = (id: string): Row => ({
  id,
  tenant_id: TENANT,
  status: 'active',
  archived_at: null,
  full_name: 'Colleague',
});

function world(): GrantWorld {
  const w = grantWorld({
    user_roles: [PERSON, OTHER].map((user_id) => ({
      id: randomUUID(),
      tenant_id: TENANT,
      user_id,
      role: 'teacher',
      organization_id: SCHOOL,
    })),
  });
  w.rows('profiles').push(profile(OTHER));
  (w.db as Row).idempotency_keys = idempotencyKeyStore();
  return w;
}

const start = () => ({
  type: 'group',
  name: 'Staff',
  participant_ids: [OTHER],
});

describe('FR-024.f a conversation is started by a holder of the send grant', () => {
  let app: INestApplication;
  const over = async (w: GrantWorld, user: Row = {}) => {
    const reads = rawReads({});
    // No member joined after the send was admitted.
    w.db.$queryRaw = (query: unknown, ...values: unknown[]) =>
      JSON.stringify(query).includes('conversation_participants')
        ? Promise.resolve([])
        : reads(query, ...values);
    app = await moduleOver(
      w,
      [SessionSecondFactorModule, RealTimeMessagesModule, App],
      { sessionId: 's-1', roles: ['teacher'], ...user },
    );
    return request(app.getHttpServer());
  };
  const created = (w: GrantWorld) => w.rows('conversations');
  afterEach(async () => {
    await app?.close();
  });

  it('lets a person holding only the grant issued at the door start one', async () => {
    const w = world();
    await grantThroughDoor(w, SEND);
    const res = await (await over(w)).post('/conversations').send(start());
    expect(res.status).toBe(201);
    expect(created(w)).toHaveLength(1);
  });

  it.each(refusals(SEND))(
    'refuses with %s and writes nothing',
    async (_n, arrange) => {
      const w = world();
      arrange(w);
      const res = await (await over(w)).post('/conversations').send(start());
      expect(res.status).toBe(403);
      expect(created(w)).toEqual([]);
    },
  );

  it('refuses a support session', async () => {
    const w = world();
    w.named(SEND);
    const res = await (
      await over(w, { actorSub: '30000000-0000-4000-8000-000000000009' })
    )
      .post('/conversations')
      .send(start());
    expect(res.status).toBe(403);
    expect(created(w)).toEqual([]);
  });

  it('reads the grant again where it writes', async () => {
    const w = world();
    const grant = w.named(SEND);
    const http = await over(w);
    const run = w.db.$transaction as (work: unknown) => Promise<unknown>;
    w.db.$transaction = (work: unknown) => {
      w.revoke(grant);
      return run(work);
    };
    const res = await http.post('/conversations').send(start());
    expect(res.status).toBe(403);
    expect(created(w)).toEqual([]);
  });

  it('answers a same-key retry only while the grant is held', async () => {
    const w = world();
    const grant = w.named(SEND);
    const http = await over(w);
    const key = randomUUID();
    const send = () =>
      http.post('/conversations').set('X-Idempotency-Key', key).send(start());
    expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(201);
    expect(created(w)).toHaveLength(1);
    w.revoke(grant);
    expect((await send()).status).toBe(403);
  });

  const opened = async (w: GrantWorld) => {
    const http = await over(w);
    const res = await http.post('/conversations').send(start());
    expect(res.status).toBe(201);
    return { http, id: created(w)[0].id as string };
  };

  it('sends in it, and refuses the send and its retry once the grant ends', async () => {
    const w = world();
    const grant = w.named(SEND);
    const { http, id } = await opened(w);
    const body = {
      content: 'Meeting at three',
      clientMessageId: randomUUID(),
    };
    const key = randomUUID();
    const send = () =>
      http
        .post(`/conversations/${id}/messages`)
        .set('X-Idempotency-Key', key)
        .send(body);
    expect((await send()).status).toBe(201);
    expect(w.rows('conversation_messages')).toHaveLength(1);
    w.revoke(grant);
    // The fake has no JSON path filter: answer the stored-send lookup with the
    // one stored row, as the database would for this client message id.
    const stored = w.rows('conversation_messages')[0];
    (w.db.conversation_messages as { findFirst: () => unknown }).findFirst =
      () => Promise.resolve(stored);
    // The same key, and the same client message id under a new key.
    expect((await send()).status).toBe(403);
    const again = await http.post(`/conversations/${id}/messages`).send(body);
    expect(again.status).toBe(403);
    expect(w.rows('conversation_messages')).toHaveLength(1);
  });

  it('stores nothing when the grant ends while the send waits', async () => {
    const w = world();
    const grant = w.named(SEND);
    const { http, id } = await opened(w);
    w.db.$executeRaw = () => {
      w.revoke(grant);
      return Promise.resolve(1);
    };
    const res = await http
      .post(`/conversations/${id}/messages`)
      .send({ content: 'Meeting at three', clientMessageId: randomUUID() });
    expect(res.status).toBe(403);
    expect(w.rows('conversation_messages')).toEqual([]);
  });
});
