/**
 * Feature 30 FR-073: department grants are the stored named school grants,
 * proven on the department create route of the module.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  refusals,
  SCHOOL,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { DepartmentsModule } from './departments.module';

jest.mock('../auth/role-grants/school-capability.catalogue', () => {
  const listed = {
    'department.manage': { spec: 'test', mfa: 'NONE' },
    'department.read': { spec: 'test', mfa: 'NONE' },
  };
  return {
    SCHOOL_CAPABILITIES: listed,
    isSchoolCapability: (id: string) =>
      Object.prototype.hasOwnProperty.call(listed, id),
  };
});
jest.setTimeout(300_000);

const CAPABILITY = 'department.manage';

describe('FR-073 department grant binding', () => {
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
    app = await moduleOver(world, [DepartmentsModule], user);
    const response = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    )
      .post('/departments')
      .send({ name: 'Science', school_id: SCHOOL });
    return response.status;
  };

  it('a stored named grant creates the department in that school', async () => {
    world.named(CAPABILITY);
    await expect(create()).resolves.toBe(201);
    expect(world.rows('departments')).toEqual([
      expect.objectContaining({ organization_id: SCHOOL, name: 'Science' }),
    ]);
  });

  it.each(refusals(CAPABILITY))('%s is refused', async (_case, arrange) => {
    arrange(world);
    // A sibling-school grant gives a scope that does not hold this school.
    expect([403, 404]).toContain(await create());
    expect(world.rows('departments')).toEqual([]);
  });

  it('an impersonated request is refused', async () => {
    world.named(CAPABILITY);
    await expect(create({ actorSub: 'someone-else' })).resolves.toBe(403);
    expect(world.rows('departments')).toEqual([]);
  });
});
