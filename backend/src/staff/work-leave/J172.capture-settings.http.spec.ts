/**
 * Feature 43 PROVISIONAL 2026-12-30 (J172) over the real WorkLeaveModule and
 * guard chain: only the database and authentication are replaced.
 */
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import request from 'supertest';
import { AuditModule } from '../../audit/audit.module';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { capabilitiesVisibleAt } from '../../auth/role-grants/school-capability-holding.helper';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { SentryService } from '../../common/monitoring/sentry.service';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { WorkLeaveModule } from './work-leave.module';

const CAPABILITY = 'employment.capture.configure';
const base = (school = SCHOOL) => `/staff/capture-settings/${school}`;

@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: SentryService, useValue: { captureException: () => undefined } },
  ],
})
class Validation {}

@Module({
  providers: [{ provide: APP_GUARD, useClass: ReleaseAdmissionGuard }],
})
class ReleaseDoor {}

describe('J172 capture settings writer', () => {
  let app: INestApplication;
  afterEach(() => app?.close());

  async function boot(
    arrange: (world: GrantWorld) => unknown,
    { secondFactor = true, release = false } = {},
  ) {
    const world = grantWorld();
    world.db.$queryRaw = () =>
      Promise.resolve([
        secondFactor
          ? { factor_id: 'f', elevated_at: new Date(), principal_epoch: 0, has_verified_factor: true } // prettier-ignore
          : { factor_id: null, elevated_at: null, principal_epoch: null, has_verified_factor: true }, // prettier-ignore
      ]);
    arrange(world);
    app = await moduleOver(
      world,
      [AuditModule, WorkLeaveModule, Validation, ...(release ? [ReleaseDoor] : [])], // prettier-ignore
      { sessionId: 's-1' },
    );
    return { world, http: request(app.getHttpServer()) };
  }
  const granted = (world: GrantWorld) => world.named(CAPABILITY);
  const settings = (world: GrantWorld) => world.rows('capture_capabilities');

  it('AC1: the holder switches QR on and off, audited, and reads it back', async () => {
    const { world, http } = await boot(granted);
    const on = await http
      .put(`${base()}/QR`)
      .send({ enabled: true })
      .expect(200);
    expect(on.body).toMatchObject({ channel: 'QR', enabled: true });
    expect(settings(world)).toHaveLength(1);
    expect(settings(world)[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      channel: 'QR',
      enabled: true,
      changed_by: PERSON,
    });
    await http.put(`${base()}/QR`).send({ enabled: true }).expect(200);
    const read = await http.get(base()).expect(200);
    expect(read.body.channels).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ channel: 'QR', enabled: true, changeable: true }), // prettier-ignore
        expect.objectContaining({ channel: 'LOCATION', enabled: false, changeable: false }), // prettier-ignore
      ]),
    );
    await http.put(`${base()}/QR`).send({ enabled: false }).expect(200);
    expect(settings(world)[0]).toMatchObject({ enabled: false });
    expect(world.rows('audit_logs')).toHaveLength(2);
  });

  it('AC1: switching on over a version the holder did not read changes nothing', async () => {
    const { world, http } = await boot(granted);
    const on = await http
      .put(`${base()}/CARD`)
      .send({ enabled: true })
      .expect(200);
    await http.put(`${base()}/CARD`).send({ enabled: false }).expect(200);
    await http
      .put(`${base()}/CARD`)
      .send({ enabled: true, expected_updated_at: on.body.updated_at })
      .expect(409);
    await http.put(`${base()}/CARD`).send({ enabled: true }).expect(409);
    expect(settings(world)[0]).toMatchObject({ enabled: false });
  });

  it.each(refusals(CAPABILITY))('AC2: refuses %s', async (_label, arrange) => {
    const { world, http } = await boot(arrange);
    await http.put(`${base()}/QR`).send({ enabled: true }).expect(403);
    await http.get(base()).expect(403);
    expect(settings(world)).toHaveLength(0);
  });

  it('AC2: refuses the holder without a proven second factor', async () => {
    const { world, http } = await boot(granted, { secondFactor: false });
    await http.put(`${base()}/QR`).send({ enabled: true }).expect(403);
    expect(settings(world)).toHaveLength(0);
  });

  it('AC2: a school or tenant outside the grant is not reached', async () => {
    const { world, http } = await boot(granted);
    await http
      .put(`${base(SIBLING)}/QR`)
      .send({ enabled: true })
      .expect(404);
    await http.get(base(SIBLING)).expect(404);
    await http
      .put(`${base()}/QR`)
      .set('x-tenant-id', OTHER_TENANT)
      .send({ enabled: true })
      .expect(403);
    expect(settings(world)).toHaveLength(0);
  });

  it.each(['LOCATION', 'BIOMETRIC'])(
    'AC3: %s cannot be switched on, with or without approval ids',
    async (channel) => {
      const { world, http } = await boot(granted);
      const refused = await http
        .put(`${base()}/${channel}`)
        .send({ enabled: true })
        .expect(403);
      expect(refused.body.error.code).toBe('WORK_LEAVE.CAPTURE.NOT_ADMITTED');
      await http
        .put(`${base()}/${channel}`)
        .send({
          enabled: true,
          impact_assessment_id: 'x',
          accessible_alternative_id: 'y',
        }) // prettier-ignore
        .expect(400);
      await http.put(`${base()}/${channel}`).send({ enabled: false }).expect(200); // prettier-ignore
      expect(settings(world)).toHaveLength(0);
    },
  );

  it('AC3: MANUAL, an unknown channel and a non-boolean are rejected', async () => {
    const { world, http } = await boot(granted);
    await http.put(`${base()}/MANUAL`).send({ enabled: true }).expect(400);
    await http.put(`${base()}/FACE`).send({ enabled: true }).expect(400);
    await http.put(`${base()}/QR`).send({ enabled: 'true' }).expect(400);
    expect(settings(world)).toHaveLength(0);
  });

  it('AC4: a release-restricted runtime refuses both routes', async () => {
    const env = jest.replaceProperty(process.env, 'NODE_ENV', 'production');
    try {
      const { world, http } = await boot(granted, { release: true });
      for (const response of [
        await http.put(`${base()}/QR`).send({ enabled: true }),
        await http.get(base()),
      ]) {
        expect(response.status).toBeGreaterThanOrEqual(400);
        expect(response.body.error.code).toMatch(/^RELEASE/);
      }
      expect(settings(world)).toHaveLength(0);
    } finally {
      env.restore();
    }
  });

  it('AC5: the projection names the capability to the holder only', async () => {
    const world = grantWorld();
    const visible = () =>
      capabilitiesVisibleAt(TENANT, SCHOOL, PERSON, new Date(), world.db as never); // prettier-ignore
    expect(await visible()).not.toContain(CAPABILITY);
    world.named(CAPABILITY);
    expect(await visible()).toContain(CAPABILITY);
  });
});
