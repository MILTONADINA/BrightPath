/**
 * Feature 60 FR-025 through HTTP with the real RolesGuard: a person who holds
 * only a stored school grant publishes a conduct policy version. Only the
 * database client and the session are doubles.
 */
import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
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
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
} from '../../common/interceptors/idempotency-window.helper';
import { idempotencyStore } from '../../identity/identity-invitation-pipeline.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { ConductAppealDecisionService } from './conduct-appeal-decision.service';
import { ConductAppealController } from './conduct-appeal.controller';
import { ConductAppealService } from './conduct-appeal.service';
import { ConductPolicyVersionService } from './conduct-policy-version.service';

class PublishModule {}

const CAPABILITY = 'conduct.policy.publish';
const PATH = '/disciplinary/conduct-policy-versions';
const INTENT = '50000000-0000-4000-8000-000000000001';
const BODY = {
  intent_id: INTENT,
  organization_id: SCHOOL,
  jurisdiction: 'KE',
  effective_from: '2026-01-01T00:00:00.000Z',
};

describe('publishing a conduct policy version (FR-025)', () => {
  let app: INestApplication;
  let w: ReturnType<typeof grantWorld>;

  beforeAll(() => {
    process.env[API_REPLAY_WINDOW_ENV] = String(24 * 60 * 60 * 1000);
    process.env[API_REPLAY_RETENTION_ENV] = String(48 * 60 * 60 * 1000);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => app.close());

  async function start(
    user: Record<string, unknown> = {},
    elevation: () => boolean = () => true,
  ) {
    w.db.$queryRaw = () => {
      const factor = elevation();
      return Promise.resolve([
        {
          factor_id: factor ? 'f' : null,
          elevated_at: factor ? new Date() : null,
          principal_epoch: factor ? 0 : null,
          has_verified_factor: factor,
        },
      ]);
    };
    w.db.idempotency_keys = idempotencyStore().prisma.idempotency_keys;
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
            { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
            { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
            {
              provide: APP_PIPE,
              useValue: new ValidationPipe({
                transform: true,
                whitelist: true,
                forbidNonWhitelisted: true,
              }),
            },
          ],
        },
      ],
      {
        sessionId: '40000000-0000-4000-8000-000000000001',
        ...user,
      },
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
    await start({}, () => false);
    const result = await publish();
    expect(result.status).toBe(403);
    expect(result.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(written()).toEqual([]);
  });

  it('FR-027 admits, after the step-up, the same intent refused before it, once', async () => {
    w.named(CAPABILITY);
    let elevated = false;
    await start({}, () => elevated);
    const send = () => publish().set('Idempotency-Key', INTENT);
    const stale = await send();
    expect(stale.status).toBe(403);
    expect(stale.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    elevated = true;
    expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(201);
    expect(written()).toHaveLength(1);
    expect(written()[0].id).toBe(INTENT);
  });

  it('FR-027 answers the stored version for a repeated intent and writes once', async () => {
    w.named(CAPABILITY);
    await start();
    const first = await publish();
    const again = await publish();
    expect(again.status).toBe(201);
    expect(again.body).toEqual(first.body);
    expect(written()).toHaveLength(1);
  });

  it('FR-027 refuses the same intent with another body', async () => {
    w.named(CAPABILITY);
    await start();
    await publish();
    const changed = await publish({ ...BODY, jurisdiction: 'UG' });
    expect(changed.status).toBe(409);
    expect(changed.body.code).toBe('DUPLICATE_INTENT_DIFFERENT_BODY');
    expect(written()).toHaveLength(1);
  });

  it('FR-027 refuses a request without an intent', async () => {
    w.named(CAPABILITY);
    await start();
    const { intent_id: _omitted, ...body } = BODY;
    expect((await publish(body)).status).toBe(400);
    expect(written()).toEqual([]);
  });

  it('FR-027 catalogues the route under its own pending id', () => {
    const rows = [...RELEASE_CATALOGUE_ENTRIES].filter(
      (entry) => entry.binding === `POST /api/v1${PATH}`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      catalogue_operation_id: CAPABILITY,
      requirement_id: 'BP-CONDUCT-POLICY-PUBLISH-001',
      idempotency: 'INTENT_ID',
    });
  });
});
