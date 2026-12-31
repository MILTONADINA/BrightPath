/**
 * J044: POST attendance/commits/:id/corrections through the real route and
 * capability guard: admitted by the stored school grant, refused without it,
 * for another tenant and in a support session. Only the database,
 * authentication and the service behind the route are replaced.
 */
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  PAST,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceCorrectionController } from './attendance-correction.controller';
import { AttendanceCorrectionService } from './attendance-correction.service';

const COMMIT = '40000000-0000-4000-8000-000000000002';
const corrections = { correct: jest.fn().mockResolvedValue({ ok: true }) };

class RouteModule {}
const route = {
  module: RouteModule,
  controllers: [AttendanceCorrectionController],
  providers: [
    { provide: PrismaService, useValue: {} },
    { provide: AttendanceCorrectionService, useValue: corrections },
  ],
};

async function post(seed: (world: GrantWorld) => unknown, user: Row = {}) {
  const world = grantWorld();
  // The shared world's teacher grant holds this capability: start with none.
  world.rows('access_grants').length = 0;
  seed(world);
  const app = await moduleOver(world, [route], user);
  try {
    return await request(app.getHttpServer())
      .post(`/attendance/commits/${COMMIT}/corrections`)
      .send({});
  } finally {
    await app.close();
  }
}

const holder =
  (overrides: Row = {}) =>
  (world: GrantWorld) =>
    world.grant({
      role: 'teacher',
      operations: [...ROLE_CAPABILITIES.teacher],
      ...overrides,
    });

describe('POST attendance/commits/:id/corrections', () => {
  beforeEach(() => corrections.correct.mockClear());

  it('admits the stored school grant, scoped to that school only', async () => {
    const response = await post(holder());
    expect(response.status).toBe(201);
    const [, tenantId, grants] = corrections.correct.mock.calls[0];
    expect(tenantId).toBe(TENANT);
    expect(JSON.stringify(grants)).toContain(SCHOOL);
  });

  it.each([
    ['no grant', () => undefined],
    ['a grant of another tenant', holder({ tenant_id: OTHER_TENANT })],
    ['an ended grant', holder({ effective_to: PAST })],
    ['a revoked grant', (world: GrantWorld) => world.revoke(holder()(world))],
  ])('refuses %s', async (_name, seed) => {
    const response = await post(seed);
    expect(response.status).toBe(403);
    expect(corrections.correct).not.toHaveBeenCalled();
  });

  it('a grant at a sibling school never widens to this school', async () => {
    const response = await post(holder({ organization_id: SIBLING }));
    expect(response.status).toBe(201);
    const scope = JSON.stringify(corrections.correct.mock.calls[0][2]);
    expect(scope).toContain(SIBLING);
    expect(scope).not.toContain(SCHOOL);
  });

  it('refuses a support session', async () => {
    const response = await post(holder(), {
      actorSub: 'operator-1',
      impersonationSessionId: 'session-1',
    });
    expect(response.status).toBe(403);
    expect(corrections.correct).not.toHaveBeenCalled();
  });
});
