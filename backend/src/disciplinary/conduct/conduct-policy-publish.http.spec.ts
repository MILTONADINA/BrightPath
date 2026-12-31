/**
 * Feature 60 FR-025 through HTTP with the real RolesGuard: a person who holds
 * only a stored school grant publishes a conduct policy version. Only the
 * database client and the session are doubles.
 */
import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductAppealDecisionService } from './conduct-appeal-decision.service';
import { ConductAppealController } from './conduct-appeal.controller';
import { ConductAppealService } from './conduct-appeal.service';
import { ConductPolicyVersionService } from './conduct-policy-version.service';

class PublishModule {}

const CAPABILITY = 'conduct.policy.publish';
const PATH = '/disciplinary/conduct-policy-versions';
const BODY = {
  organization_id: SCHOOL,
  jurisdiction: 'KE',
  effective_from: '2026-01-01T00:00:00.000Z',
};

describe('publishing a conduct policy version (FR-025)', () => {
  let app: INestApplication;
  let w: ReturnType<typeof grantWorld>;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => app.close());

  async function start(user: Record<string, unknown> = {}, factor = true) {
    w.db.$queryRaw = () =>
      Promise.resolve([
        {
          factor_id: factor ? 'f' : null,
          elevated_at: factor ? new Date() : null,
          principal_epoch: factor ? 0 : null,
          has_verified_factor: factor,
        },
      ]);
    app = await moduleOver(
      w,
      [
        {
          module: PublishModule,
          controllers: [ConductAppealController],
          providers: [
            ConductPolicyVersionService,
            { provide: PrismaService, useValue: {} },
            { provide: ConductAppealService, useValue: {} },
            { provide: ConductAppealDecisionService, useValue: {} },
          ],
        },
      ],
      {
        sessionId: '40000000-0000-4000-8000-000000000001',
        ...user,
      },
    );
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true }),
    );
  }
  const publish = (body: object = BODY) =>
    request(app.getHttpServer()).post(PATH).send(body);
  const written = () => w.rows('conduct_policy_versions');

  beforeEach(() => {
    w = grantWorld();
    w.rows('public_users').push({
      id: PERSON,
      tenant_id: TENANT,
      status: 'active',
      deleted_at: null,
    });
  });

  it('admits a grant-only holder at the school named, and writes the version', async () => {
    w.named(CAPABILITY);
    await start();
    const result = await publish();
    expect(result.status).toBe(201);
    expect(written()).toHaveLength(1);
    expect(written()[0]).toMatchObject({
      organization_id: SCHOOL,
      created_by: PERSON,
    });
  });

  it.each([
    ['no grant', () => undefined],
    [
      'a grant at another school only',
      () => w.named(CAPABILITY, { organization_id: SIBLING }),
    ],
    [
      'a grant of another tenant',
      () => w.named(CAPABILITY, { tenant_id: OTHER_TENANT }),
    ],
  ])('refuses %s', async (_name, seed) => {
    seed();
    await start();
    const result = await publish();
    expect([403, 404]).toContain(result.status);
    expect(written()).toEqual([]);
  });

  it('refuses a support session', async () => {
    w.named(CAPABILITY);
    await start({ actorSub: '30000000-0000-4000-8000-000000000009' });
    expect((await publish()).status).toBe(403);
    expect(written()).toEqual([]);
  });

  it('asks a second factor of the grant holder', async () => {
    w.named(CAPABILITY);
    await start({}, false);
    const result = await publish();
    expect(result.status).toBe(403);
    expect(result.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(written()).toEqual([]);
  });
});
