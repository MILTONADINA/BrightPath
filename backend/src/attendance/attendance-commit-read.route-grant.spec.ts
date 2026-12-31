/**
 * J045: GET attendance/configured-sessions/:id/commit through the real route
 * and capability guard: admitted by the stored school grant of a correction or
 * projection capability, refused without it. Only the database,
 * authentication and the service behind the route are replaced.
 */
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  PAST,
  SCHOOL,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceCommitReadController } from './attendance-commit-read.controller';
import { AttendanceCommitReadService } from './attendance-commit-read.service';

const SESSION = '40000000-0000-4000-8000-000000000003';
const commits = { committed: jest.fn().mockResolvedValue({}) };

class RouteModule {}
const route = {
  module: RouteModule,
  controllers: [AttendanceCommitReadController],
  providers: [
    { provide: PrismaService, useValue: {} },
    { provide: AttendanceCommitReadService, useValue: commits },
  ],
};

async function get(seed: (world: GrantWorld) => unknown) {
  const world = grantWorld();
  // The shared world's teacher grant: start with none.
  world.rows('access_grants').length = 0;
  seed(world);
  const app = await moduleOver(world, [route]);
  try {
    return await request(app.getHttpServer()).get(
      `/attendance/configured-sessions/${SESSION}/commit`,
    );
  } finally {
    await app.close();
  }
}

const holder =
  (capability: string, overrides: Row = {}) =>
  (world: GrantWorld) =>
    world.grant({
      role: 'school_administrator',
      operations: [capability],
      ...overrides,
    });

describe('GET attendance/configured-sessions/:id/commit', () => {
  beforeEach(() => commits.committed.mockClear());

  it.each(['BP-ATTENDANCE-CORRECT-001', 'BP-ATTENDANCE-PROJECTION-001'])(
    'admits a stored %s grant, scoped to that school only',
    async (capability) => {
      const response = await get(holder(capability));
      expect(response.status).toBe(200);
      const [, tenantId, authority, id] = commits.committed.mock.calls[0];
      expect([tenantId, id]).toEqual([TENANT, SESSION]);
      expect(JSON.stringify(authority)).toContain(SCHOOL);
    },
  );

  const correct = 'BP-ATTENDANCE-CORRECT-001';
  it.each([
    ['no grant', () => undefined],
    // Capabilities follow the grant's role; this one holds neither.
    [
      'a grant of a role without it',
      holder(correct, { role: 'finance_preparer' }),
    ],
    ['a grant of another tenant', holder(correct, { tenant_id: OTHER_TENANT })],
    ['an ended grant', holder(correct, { effective_to: PAST })],
    [
      'a revoked grant',
      (world: GrantWorld) => world.revoke(holder(correct)(world)),
    ],
  ])('refuses %s', async (_name, seed) => {
    const response = await get(seed);
    expect(response.status).toBe(403);
    expect(commits.committed).not.toHaveBeenCalled();
  });
});
