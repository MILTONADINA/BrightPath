/**
 * Feature 30 FR-073, AS-SC12: a person with `access_grants` rows only (no
 * `user_roles` row) sends and edits over the real guard chain. Only the
 * session and the database are replaced.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  moduleOver,
  grantWorld,
  SCHOOL,
  SIBLING,
  PERSON,
  TENANT,
  OTHER_TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { CommunicationModule } from './communication.module';

jest.setTimeout(300_000);

const CAPABILITY = 'communication.message.send';
const HERE = '30000000-0000-4000-8000-000000000011';

describe('FR-073 a grant-only sender', () => {
  let app: INestApplication | undefined;
  let world: GrantWorld;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    world = grantWorld({
      staff: [
        {
          id: 'staff-here',
          user_id: HERE,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          deleted_at: null,
          employment_status: 'active',
        },
      ],
    });
    world.rows('profiles').push({
      id: HERE,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    });
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const call = async (
    method: 'post' | 'patch',
    path: string,
    body: Row,
    user: Row = {},
  ) => {
    await app?.close();
    app = await moduleOver(world, [CommunicationModule], user);
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const response = await request(server)[method](path).send(body);
    return response.status;
  };
  const send = (user: Row = {}, extra: Row = {}) =>
    call(
      'post',
      '/communication/messages',
      { subject: 'hello', body: 'text', recipients: [HERE], ...extra },
      user,
    );
  const label = (role: string) =>
    world.rows('user_roles').push({
      id: 'role-row',
      user_id: PERSON,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      role,
    });

  it('sends a message and then edits it', async () => {
    world.named(CAPABILITY);
    await expect(send()).resolves.toBe(201);
    const [message] = world.rows('messages');
    Object.assign(message, {
      id: '40000000-0000-4000-8000-000000000001',
      deleted_at: null,
    });
    await expect(
      call('patch', `/communication/messages/${String(message.id)}`, {
        subject: 'after',
      }),
    ).resolves.toBe(200);
    expect(message.subject).toBe('after');
  });

  it.each<[string, () => unknown]>([
    ['no grant', () => undefined],
    [
      'a sibling grant only',
      () => world.named(CAPABILITY, { organization_id: SIBLING }),
    ],
    ['a revoked grant', () => world.revoke(world.named(CAPABILITY))],
  ])('refuses %s', async (_case, arrange) => {
    arrange();
    // A sibling-school grant admits at the sibling, which HERE is not in.
    const status = await send();
    expect([403, 404]).toContain(status);
    expect(world.rows('messages')).toEqual([]);
  });

  it('refuses an impersonated request', async () => {
    world.named(CAPABILITY);
    await expect(send({ actorSub: 'someone-else' })).resolves.toBe(403);
    expect(world.rows('messages')).toEqual([]);
  });

  it('refuses a request that names another tenant', async () => {
    world.named(CAPABILITY);
    await expect(send({}, { tenant_id: OTHER_TENANT })).resolves.toBe(403);
    expect(world.rows('messages')).toEqual([]);
  });

  it('keeps the role matrix narrowing for a label the sender holds', async () => {
    world.named(CAPABILITY);
    label('nurse');
    world.rows('communication_role_permissions').push({
      tenant_id: TENANT,
      role: 'nurse',
      channel: 'in_app',
      can_send: false,
      can_broadcast: false,
      requires_approval: false,
      daily_limit: null,
    });
    await expect(send()).resolves.toBe(403);
    expect(world.rows('messages')).toEqual([]);
  });
});
