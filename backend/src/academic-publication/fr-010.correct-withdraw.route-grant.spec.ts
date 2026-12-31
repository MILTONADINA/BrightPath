/**
 * J053 / J054: POST academic-publication/grades/:versionId/corrections and
 * /withdrawal through the real route and capability guard: admitted by the
 * stored school grant for that school only, refused without it and in a
 * support session. Only the database, authentication and the two services
 * behind the route are replaced.
 */
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  PAST,
  SCHOOL,
  SIBLING,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicPublicationPublicationController } from './academic-publication-publication.controller';
import { GradeCorrectionService } from './grade-correction.service';
import { GradePublicationService } from './grade-publication.service';

const VERSION = '40000000-0000-4000-8000-000000000001';

const corrections = { correct: jest.fn().mockResolvedValue({ ok: true }) };
const publications = { withdraw: jest.fn().mockResolvedValue({ ok: true }) };

class RouteModule {}
const route = {
  module: RouteModule,
  controllers: [AcademicPublicationPublicationController],
  providers: [
    { provide: PrismaService, useValue: {} },
    { provide: GradeCorrectionService, useValue: corrections },
    { provide: GradePublicationService, useValue: publications },
  ],
};

async function post(
  path: string,
  seed: (world: GrantWorld) => unknown,
  user: Row = {},
) {
  const world = grantWorld();
  seed(world);
  const app = await moduleOver(world, [route], user);
  try {
    return await request(app.getHttpServer())
      .post(`/academic-publication/grades/${VERSION}/${path}`)
      .send({});
  } finally {
    await app.close();
  }
}

const administrator =
  (overrides: Row = {}) =>
  (world: GrantWorld) =>
    world.grant({
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
      ...overrides,
    });

describe.each([
  ['corrections', corrections.correct],
  ['withdrawal', publications.withdraw],
])('POST grades/:versionId/%s', (path, effect) => {
  beforeEach(() => effect.mockClear());

  it('admits the stored school grant, scoped to that school only', async () => {
    const response = await post(path, administrator());
    expect(response.status).toBe(201);
    expect(effect).toHaveBeenCalledTimes(1);
    const actor = JSON.stringify(effect.mock.calls[0][0]);
    expect(actor).toContain(SCHOOL);
  });

  it.each([
    ['no grant', () => undefined],
    ['a grant of another tenant', administrator({ tenant_id: OTHER_TENANT })],
    ['an ended grant', administrator({ effective_to: PAST })],
    [
      'a revoked grant',
      (world: GrantWorld) => world.revoke(administrator()(world)),
    ],
  ])('refuses %s', async (_name, seed) => {
    const response = await post(path, seed);
    expect(response.status).toBe(403);
    expect(effect).not.toHaveBeenCalled();
  });

  it('a grant at a sibling school never widens to this school', async () => {
    const response = await post(
      path,
      administrator({ organization_id: SIBLING }),
    );
    expect(response.status).toBe(201);
    const actor = JSON.stringify(effect.mock.calls[0][0]);
    expect(actor).toContain(SIBLING);
    expect(actor).not.toContain(SCHOOL);
  });

  it('refuses a support session', async () => {
    const response = await post(path, administrator(), {
      actorSub: 'operator-1',
      impersonationSessionId: 'session-1',
    });
    expect(response.status).toBe(403);
    expect(effect).not.toHaveBeenCalled();
  });
});
