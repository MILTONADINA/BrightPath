/**
 * Feature 30 FR-073: alumni event grants are the stored named school grants,
 * proven on the registration policy route of the alumni module.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  refusals,
  SCHOOL,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { AlumniModule } from './alumni.module';

jest.mock('../auth/role-grants/school-capability.catalogue', () => {
  const listed = {
    'alumni.event.policy.manage': { spec: 'test', mfa: 'NONE' },
  };
  return {
    SCHOOL_CAPABILITIES: listed,
    isSchoolCapability: (id: string) =>
      Object.prototype.hasOwnProperty.call(listed, id),
  };
});
jest.setTimeout(300_000);

const CAPABILITY = 'alumni.event.policy.manage';

describe('FR-073 alumni event grant binding', () => {
  let app: INestApplication | undefined;
  let world: GrantWorld;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    world = grantWorld();
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const create = async (user = {}) => {
    app = await moduleOver(world, [AlumniModule], user);
    const response = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    )
      .post('/alumni/registration-policies')
      .send({
        intent_id: randomUUID(),
        organization_id: SCHOOL,
        capacity: 40,
        window_start: '2027-01-01T00:00:00Z',
        window_end: '2027-02-01T00:00:00Z',
        waitlist_enabled: false,
        hold_minutes: 30,
      });
    return response.status;
  };

  it('a stored named grant creates the policy in that school', async () => {
    world.named(CAPABILITY);
    await expect(create()).resolves.toBe(201);
    expect(world.rows('alumni_event_registration_policies')).toEqual([
      expect.objectContaining({ organization_id: SCHOOL, capacity: 40 }),
    ]);
  });

  it.each(refusals(CAPABILITY))('%s is refused', async (_case, arrange) => {
    arrange(world);
    // A sibling-school grant gives a scope that does not hold this school.
    expect([403, 404]).toContain(await create());
    expect(world.rows('alumni_event_registration_policies')).toEqual([]);
  });

  it('an impersonated request is refused', async () => {
    world.named(CAPABILITY);
    await expect(create({ actorSub: 'someone-else' })).resolves.toBe(403);
    expect(world.rows('alumni_event_registration_policies')).toEqual([]);
  });
});
