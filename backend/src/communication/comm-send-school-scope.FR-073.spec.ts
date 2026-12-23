/**
 * Feature 30 FR-073: every send the bound communication source opens stays in
 * the school the grant was asked for. Recipients, students and drafts of a
 * sibling school are refused and nothing is written.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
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

const HERE = '50000000-0000-4000-8000-000000000001';
const THERE = '50000000-0000-4000-8000-000000000002';
const MESSAGE = '40000000-0000-4000-8000-000000000001';
const DRAFT = '40000000-0000-4000-8000-000000000002';
const STUDENT_THERE = '60000000-0000-4000-8000-000000000002';

/** A staff recipient of one school, as the school-bearing records hold one. */
const person = (id: string) => ({
  id,
  tenant_id: TENANT,
  status: 'active',
  archived_at: null,
});
const staff = (user_id: string, organization_id: string) => ({
  id: randomUUID(),
  tenant_id: TENANT,
  user_id,
  profile_id: user_id,
  organization_id,
  deleted_at: null,
});

describe('FR-073 a send stays in the granted school', () => {
  let app: INestApplication | undefined;
  let world: GrantWorld;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    world = grantWorld({
      staff: [staff(HERE, SCHOOL), staff(THERE, SIBLING)],
      students: [
        {
          id: STUDENT_THERE,
          tenant_id: TENANT,
          organization_id: SIBLING,
          deleted_at: null,
          first_name: 'S',
          last_name: 'T',
        },
      ],
      messages: [
        {
          id: MESSAGE,
          tenant_id: TENANT,
          sender_id: PERSON,
          subject: 'before',
          content: 'text',
        },
      ],
      message_recipients: [
        { message_id: MESSAGE, tenant_id: TENANT, recipient_id: THERE },
      ],
      communications: [
        {
          id: DRAFT,
          tenant_id: TENANT,
          sender_id: PERSON,
          type: 'in_app',
          subject: 's',
          body: 'b',
          status: 'draft',
        },
      ],
      communication_recipients: [
        {
          communication_id: DRAFT,
          tenant_id: TENANT,
          recipient_id: THERE,
          recipient_type: 'staff',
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
    world.rows('profiles').push(person(HERE), person(THERE));
    world.db.$queryRaw = () =>
      Promise.resolve([world.rows('communications')[0]]);
    world.named('communication.message.send');
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  let answer: { message?: string } = {};
  const call = async (method: 'post' | 'patch', path: string, body: Row) => {
    app = await moduleOver(world, [CommunicationModule]);
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const response = await request(server)[method](path).send(body);
    answer = response.body as { message?: string };
    return response.status;
  };
  const send = (recipients: string[]) =>
    call('post', '/communication/messages', {
      subject: 'hello',
      body: 'text',
      recipients,
    });
  const written = () => [
    world.rows('messages').length,
    world.rows('message_recipients').length,
  ];

  it('sends to a person of the granted school', async () => {
    await expect(send([HERE])).resolves.toBe(201);
    expect(written()).toEqual([2, 2]);
  });

  it.each([
    ['a recipient of a sibling school', [THERE]],
    ['recipients of both schools', [HERE, THERE]],
  ])('refuses the whole send to %s', async (_case, recipients) => {
    await expect(send(recipients)).resolves.toBe(404);
    expect(written()).toEqual([1, 1]);
  });

  it('does not edit a message that reaches a sibling school', async () => {
    await expect(
      call('patch', `/communication/messages/${MESSAGE}`, {
        subject: 'after',
      }),
    ).resolves.toBe(404);
    expect(world.rows('messages')[0].subject).toBe('before');
  });

  it('does not send a draft that names a sibling school recipient', async () => {
    await expect(
      call('post', `/communications/${DRAFT}/send`, {}),
    ).resolves.toBe(404);
    expect(world.rows('communications')[0].status).toBe('draft');
  });

  it('does not take a parent message about a sibling school student', async () => {
    world.rows('user_roles')[0].role = 'parent';
    await expect(
      call('post', '/communication/messages/parent-to-school', {
        studentId: STUDENT_THERE,
        body: 'text',
      }),
    ).resolves.toBe(403);
    // The school refusal, not the later parent-child one.
    expect(answer.message).toBe('Student not found in your school');
    expect(written()).toEqual([1, 1]);
  });

  it('does not notify a person of a sibling school', async () => {
    await expect(
      call('post', '/notifications', {
        user_id: THERE,
        message: 'text',
        type: 'in_app',
      }),
    ).resolves.toBe(404);
    expect(world.rows('notifications')).toEqual([]);
  });
});
