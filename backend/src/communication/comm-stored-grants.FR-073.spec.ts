/**
 * Feature 30 FR-073: communication grants are the stored named school grants,
 * proven on a message.send route of the communication module.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  moduleOver,
  grantWorld,
  SCHOOL,
  refusals,
  PERSON,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { CommunicationModule } from './communication.module';

jest.mock('../auth/role-grants/school-capability.catalogue', () => {
  const listed = {
    'communication.message.send': { spec: 'test', mfa: 'NONE' },
  };
  return {
    SCHOOL_CAPABILITIES: listed,
    isSchoolCapability: (id: string) =>
      Object.prototype.hasOwnProperty.call(listed, id),
  };
});
jest.setTimeout(300_000);

const MESSAGE = '40000000-0000-4000-8000-000000000001';
const CAPABILITY = 'communication.message.send';

describe('FR-073 communication grant binding', () => {
  let app: INestApplication | undefined;
  let world: GrantWorld;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    world = grantWorld({
      messages: [
        {
          id: MESSAGE,
          tenant_id: TENANT,
          sender_id: PERSON,
          subject: 'before',
          content: 'text',
          deleted_at: null,
        },
      ],
    });
    // RolesGuard on the communication controllers still reads a label row; it
    // goes when the grant opt-in of the route guard is applied to these routes.
    world.rows('user_roles').push({
      id: 'role-row',
      user_id: PERSON,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      role: 'teacher',
    });
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const edit = async (user = {}) => {
    app = await moduleOver(world, [CommunicationModule], user);
    const response = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    )
      .patch(`/communication/messages/${MESSAGE}`)
      .send({ subject: 'after' });
    return [response.status, response.body as { message?: string }] as const;
  };

  it('a stored named grant admits the send step', async () => {
    world.named(CAPABILITY);
    const [status, body] = await edit();
    expect([status, body]).toEqual([200, expect.anything()]);
    expect(world.rows('messages')[0].subject).toBe('after');
  });

  it.each(refusals(CAPABILITY))('%s is refused', async (_case, arrange) => {
    arrange(world);
    const [status, body] = await edit();
    expect(status).toBe(403);
    expect(body.message).toBe('COMM_CAPABILITY_NOT_GRANTED');
    expect(world.rows('messages')[0].subject).toBe('before');
  });

  it('an impersonated request is refused', async () => {
    world.named(CAPABILITY);
    const [status] = await edit({ actorSub: 'someone-else' });
    expect(status).toBe(403);
    expect(world.rows('messages')[0].subject).toBe('before');
  });
});
