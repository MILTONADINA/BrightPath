/**
 * features/feature-52 FR-004, feature 09 (P5-38): a holder of the stored export
 * grant asks with a reason, another holder approves, and only the requester reads
 * the content; withdrawn words are never in it. Controller, guard, services and
 * grant reader are real; the database is in memory.
 */
import { ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import {
  grantWorld,
  moduleOver,
  PERSON,
  refusals,
  SCHOOL,
  TENANT,
  type GrantWorld,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';
import * as secondFactor from '../../auth/role-grants/session-second-factor';
import { commExportReplayView } from './comm-message-export-authority.helper';
import { CommMessageExportModule } from './comm-message-export.module';
import { CommMessageExportPolicy } from './comm-message-export.policy';

const CAP = 'communication.message.export';
const APPROVER = '30000000-0000-4000-8000-0000000000aa';
const CONVERSATION = '60000000-0000-4000-8000-000000000001';
const AUDIENCE = '70000000-0000-4000-8000-000000000001';
const INTENT = '80000000-0000-4000-8000-000000000001';
const M = (n: number) => `90000000-0000-4000-8000-00000000000${n}`;
const REASON = 'Safeguarding review asked by the head';

interface World extends GrantWorld {
  elevated: boolean;
}

function world(): World {
  const message = (n: number, content: string, is_deleted = false) => ({
    id: M(n),
    tenant_id: TENANT,
    conversation_id: CONVERSATION,
    sender_id: APPROVER,
    content,
    is_deleted,
    created_at: new Date(2026, 0, n),
  });
  const w = Object.assign(
    grantWorld({
      comm_dispatch_audiences: [
        {
          id: AUDIENCE,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          conversation_id: CONVERSATION,
          published_by: 'publisher',
        },
      ],
      conversation_messages: [
        message(1, 'first words'),
        message(2, 'second words'),
        message(3, 'withdrawn words', true),
      ],
      comm_moderation_restrictions: [],
      comm_message_exports: [],
      audit_logs: [],
    }),
    { elevated: true },
  );
  w.rows('profiles').push({
    id: APPROVER,
    tenant_id: TENANT,
    status: 'active',
    archived_at: null,
  });
  w.grant({
    principal_id: APPROVER,
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });
  w.db.$queryRaw = (query: { sql?: string } | string[]) => {
    const sql = Array.isArray(query) ? query.join(' ') : (query.sql ?? '');
    return Promise.resolve(
      w.elevated && sql.includes('auth_mfa_elevations')
        ? [
            {
              factor_id: 'factor',
              elevated_at: new Date(),
              principal_epoch: 1,
              has_verified_factor: true,
            },
          ]
        : [],
    );
  };
  return w;
}

function holder(w: World, principal_id = PERSON) {
  return w.named(CAP, { principal_id, mfa_condition: 'REQUIRED' });
}

async function call(
  w: World,
  method: 'get' | 'post',
  path: string,
  body?: Row,
  user: Row = {},
) {
  const app = await moduleOver(w, [CommMessageExportModule], {
    sessionId: 'session-1',
    ...user,
  });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.init();
  const server = request(app.getHttpServer() as App);
  const url = `/communication/message-exports${path}`;
  const res = await (method === 'get'
    ? server.get(url)
    : server.post(url).send(body));
  await app.close();
  return res;
}

const ask = (w: World, over: Row = {}, user: Row = {}) =>
  call(
    w,
    'post',
    '',
    {
      organization_id: SCHOOL,
      audience_ref: AUDIENCE,
      reason: REASON,
      intent_id: INTENT,
      ...over,
    },
    user,
  );
const approve = (w: World, id: string, user: Row = { sub: APPROVER }) =>
  call(
    w,
    'post',
    `/${id}/approve`,
    { organization_id: SCHOOL, version: 1 },
    user,
  );
const read = (w: World, id: string, user: Row = {}) =>
  call(w, 'get', `/${id}/content?organization_id=${SCHOOL}`, undefined, user);

const decided = () =>
  jest.spyOn(CommMessageExportPolicy.prototype, 'current').mockReturnValue({
    row_limit: 100,
    retention_seconds: 3600,
    data_classes: ['TENANT_COMMUNICATION_RECORD'],
    key_custody_ref: 'test-custody',
  });

const idOf = (res: { body: unknown }) => (res.body as { id: string }).id;

describe('P5-38 message export (feature 52 FR-004)', () => {
  beforeEach(() => {
    jest.spyOn(secondFactor, 'sessionFactorProven').mockReturnValue(true);
  });
  afterEach(() => jest.restoreAllMocks());

  it('asks with a reason, is approved by another holder and never carries withdrawn words', async () => {
    decided();
    const w = world();
    holder(w);
    holder(w, APPROVER);
    const asked = await ask(w);
    expect(asked.body).toMatchObject({ state: 'REQUESTED', reason: REASON });
    const approved = await approve(w, idOf(asked));
    expect(approved.body).toMatchObject({ state: 'READY', message_count: 2 });

    // Withdrawn after approval: its words leave the export too.
    w.rows('conversation_messages')[1].is_deleted = true;
    const got = await read(w, idOf(asked));
    expect(got.status).toBe(200);
    expect(JSON.stringify(got.body)).toContain('first words');
    expect(JSON.stringify(got.body)).not.toMatch(
      /second words|withdrawn words/,
    );
    expect(w.rows('audit_logs')).toHaveLength(3);
  });

  it('refuses the requester as approver and the approver as reader', async () => {
    decided();
    const w = world();
    holder(w);
    holder(w, APPROVER);
    const id = idOf(await ask(w));
    const own = await approve(w, id, {});
    expect(own.status).toBe(403);
    expect(w.rows('comm_message_exports')[0].state).toBe('REQUESTED');
    await approve(w, id);
    expect((await read(w, id, { sub: APPROVER })).status).toBe(404);
  });

  it('exports nothing while custody and retention are undecided', async () => {
    const w = world();
    holder(w);
    holder(w, APPROVER);
    const id = idOf(await ask(w));
    const res = await approve(w, id);
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).toContain('COMM_EXPORT_CUSTODY_UNDECIDED');
    expect((await read(w, id)).status).toBe(409);
  });

  it.each(refusals(CAP))('refuses %s', async (_name, prepare) => {
    const w = world();
    prepare(w);
    expect([403, 404]).toContain((await ask(w)).status);
    expect(w.rows('comm_message_exports')).toEqual([]);
  });

  it('refuses a support session', async () => {
    const w = world();
    holder(w);
    const res = await ask(
      w,
      {},
      { actorSub: APPROVER, impersonationSessionId: 'support-1' },
    );
    expect(res.status).toBe(403);
  });

  it('writes nothing when the factor ran out before the write, and the key is free', async () => {
    const w = world();
    holder(w);
    w.elevated = false;
    expect((await ask(w)).status).toBe(403);
    expect(w.rows('comm_message_exports')).toEqual([]);
    w.elevated = true;
    expect((await ask(w)).status).toBe(200);
  });

  it('returns the first request for the same intent only to a live holder', async () => {
    const w = world();
    const grant = holder(w);
    const first = idOf(await ask(w));
    expect(idOf(await ask(w))).toBe(first);
    const other = await ask(w, { reason: 'Another reason entirely' });
    expect(other.status).toBe(409);
    w.revoke(grant);
    expect((await ask(w)).status).toBe(403);
    expect(w.rows('comm_message_exports')).toHaveLength(1);
  });

  it('repeats a stored answer only after the same live read', async () => {
    const w = world();
    const grant = holder(w);
    const req = {
      user: { sub: PERSON, tenant_id: TENANT, sessionId: 'session-1' },
      body: { organization_id: SCHOOL },
    } as never;
    const replay = () =>
      commExportReplayView(w.db as never, TENANT, { id: 'x' }, req);
    await expect(replay()).resolves.toEqual({ id: 'x' });
    w.elevated = false;
    await expect(replay()).rejects.toThrow();
    w.elevated = true;
    w.revoke(grant);
    await expect(replay()).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
  });
});
