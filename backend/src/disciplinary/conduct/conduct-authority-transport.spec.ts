import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ConductAuthorityController } from './conduct-authority.controller';
import { ConductSafetyAssignmentController } from './conduct-safety-assignment.controller';
import { ConductPurposeGrantService } from './conduct-purpose-grant.service';
import { ConductSafetyAssignmentService } from './conduct-safety-assignment.service';
import { conductAuthorityActor } from './conduct-authority-actor.helper';
import { DisciplinaryModule } from '../disciplinary.module';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  actor,
  ACTOR,
  dto,
  inOneYear,
  nominationFor,
  RECIPIENT,
  SCHOOL,
  TENANT,
  uid,
  world,
} from './conduct-authority-db.spec-helper';
import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';

it('registers both authority controllers and lifecycle services in the production module', () => {
  expect(Reflect.getMetadata('controllers', DisciplinaryModule)).toEqual(
    expect.arrayContaining([
      ConductAuthorityController,
      ConductSafetyAssignmentController,
    ]),
  );
  expect(Reflect.getMetadata('providers', DisciplinaryModule)).toEqual(
    expect.arrayContaining([
      ConductPurposeGrantService,
      ConductSafetyAssignmentService,
    ]),
  );
});

async function appFor(
  w: ReturnType<typeof world>,
  releaseGuard = false,
): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers: [
      ConductAuthorityController,
      ConductSafetyAssignmentController,
    ],
    providers: [
      ConductPurposeGrantService,
      ConductSafetyAssignmentService,
      NamedApproverService,
      { provide: PrismaService, useValue: w.db.client() },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (ctx: {
        switchToHttp(): { getRequest(): { user: object } };
      }) => {
        ctx.switchToHttp().getRequest().user = {
          sub: ACTOR,
          tenant_id: TENANT,
        };
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  app.useLogger(false);
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  if (releaseGuard)
    app.useGlobalGuards(new ReleaseAdmissionGuard(new Reflector()));
  await app.init();
  return app;
}

it('transports exact purpose issue/renew/withdraw DTOs, server identity and minimal published receipts', async () => {
  const w = world(),
    app = await appFor(w);
  try {
    const issued = await request(app.getHttpServer())
      .post('/disciplinary/conduct/purpose-grants')
      .send({
        ...dto(),
        principal_id: RECIPIENT,
        partition: 'witness',
        expires_at: inOneYear().toISOString(),
      })
      .expect(201);
    const id = String(issued.body.id);
    expect(issued.body).toEqual({ id, version: 1 });
    const renewed = await request(app.getHttpServer())
      .post(`/disciplinary/conduct/purpose-grants/${id}/renewals`)
      .send({
        ...dto(2),
        expected_version: 1,
        expires_at: inOneYear().toISOString(),
      })
      .expect(201);
    expect(renewed.body).toEqual({ id: expect.any(String), version: 2 });
    const withdrawn = await request(app.getHttpServer())
      .post(`/disciplinary/conduct/purpose-grants/${id}/withdrawals`)
      .send({ ...dto(3), expected_version: 1 })
      .expect(201);
    expect(withdrawn.body).toEqual({ id, version: 1 });
    expect(w.db.rows('conduct_purpose_grants')[0]).toMatchObject({
      principal_id: RECIPIENT,
      partition: 'witness',
      granted_by: ACTOR,
      organization_id: SCHOOL,
      tenant_id: TENANT,
    });
    for (const [handler, response] of [
      ['issuePurpose', issued.body],
      ['renewPurpose', renewed.body],
      ['withdrawPurpose', withdrawn.body],
    ] as const)
      expect(
        routeResponseMismatches(ConductAuthorityController, handler, response),
      ).toEqual([]);
  } finally {
    await app.close();
  }
});

it.each(['conduct_safety_authority', 'conduct_retention_operator'])(
  'transports distinct %s lifecycle operations',
  async (capability) => {
    const w = world(),
      app = await appFor(w);
    try {
      const authority_grant_id = nominationFor(
        capability === 'conduct_safety_authority'
          ? 'safety.appoint'
          : 'retention.appoint',
      );
      const appointed = await request(app.getHttpServer())
        .post('/disciplinary/conduct/safety-assignments')
        .send({
          ...dto(),
          authority_grant_id,
          principal_id: RECIPIENT,
          capability,
        })
        .expect(201);
      const id = String(appointed.body.id);
      const revoked = await request(app.getHttpServer())
        .post(`/disciplinary/conduct/safety-assignments/${id}/revocations`)
        .send({ ...dto(2), authority_grant_id, expected_version: 1 })
        .expect(201);
      expect(revoked.body).toEqual({ id, version: 2 });
      const reinstated = await request(app.getHttpServer())
        .post(`/disciplinary/conduct/safety-assignments/${id}/reinstatements`)
        .send({ ...dto(3), authority_grant_id, expected_version: 2 })
        .expect(201);
      expect(reinstated.body).toEqual({ id, version: 3 });
      expect(w.db.rows('conduct_safety_assignments')[0]).toMatchObject({
        capability,
        user_id: RECIPIENT,
        version: 3,
        revoked_at: null,
      });
      for (const [handler, response] of [
        ['appoint', appointed.body],
        ['revoke', revoked.body],
        ['reinstate', reinstated.body],
      ] as const)
        expect(
          routeResponseMismatches(
            ConductSafetyAssignmentController,
            handler,
            response,
          ),
        ).toEqual([]);
    } finally {
      await app.close();
    }
  },
);

it('DTOs reject unknown fields, spoofed actors, wrong types, unbounded versions and non-UUID paths before effects', async () => {
  const w = world(),
    app = await appFor(w);
  const body = {
    ...dto(),
    principal_id: RECIPIENT,
    partition: 'witness',
    expires_at: inOneYear().toISOString(),
  };
  try {
    for (const changed of [
      { ...body, actor_id: RECIPIENT },
      { ...body, organization_id: 'not-a-uuid' },
      { ...body, expected_version: -1 },
      { ...body, expected_authority_version: '1' },
      { ...body, partition: 'all' },
      { ...body, expires_at: 'invalid' },
      { ...body, reason_code: 'Narrative text' },
    ]) {
      await request(app.getHttpServer())
        .post('/disciplinary/conduct/purpose-grants')
        .send(changed)
        .expect(400);
    }
    await request(app.getHttpServer())
      .post('/disciplinary/conduct/purpose-grants/not-a-uuid/withdrawals')
      .send(dto())
      .expect(400);
    await request(app.getHttpServer())
      .post('/disciplinary/conduct/safety-assignments')
      .send({ ...dto(), principal_id: RECIPIENT, capability: 'admin' })
      .expect(400);
    expect(w.db.rows('conduct_authority_events')).toEqual([]);
    expect(w.db.queries).toEqual([]);
  } finally {
    await app.close();
  }
});

it('all six routes answer behind the release admission guard outside a restricted runtime (FR-026)', async () => {
  const w = world(),
    app = await appFor(w, true);
  try {
    for (const path of [
      'purpose-grants',
      `purpose-grants/${uid(20)}/renewals`,
      `purpose-grants/${uid(20)}/withdrawals`,
      'safety-assignments',
      `safety-assignments/${uid(20)}/revocations`,
      `safety-assignments/${uid(20)}/reinstatements`,
    ]) {
      // An empty body reaches validation: no release refusal stands before it.
      await request(app.getHttpServer())
        .post(`/disciplinary/conduct/${path}`)
        .send({})
        .expect(400);
    }
    expect(w.db.queries).toEqual([]);
    expect(w.db.rows('audit_logs')).toEqual([]);
  } finally {
    await app.close();
  }
});

it('actor custody uses only the server session proof, flags impersonation and refuses missing identity', async () => {
  const w = world(),
    session = uid(55);
  const req = { user: { sub: ACTOR, tenant_id: TENANT, sessionId: session } };
  expect(
    await conductAuthorityActor(w.db.client(), {
      user: { sub: ACTOR, tenant_id: TENANT },
    }),
  ).toEqual(actor);
  expect(await conductAuthorityActor(w.db.client(), req)).toEqual(actor);
  w.db.seed('session_reauth_proofs', {
    tenant_id: TENANT,
    user_id: ACTOR,
    session_id: session,
    authenticated_at: new Date(),
    method: 'totp',
  });
  expect(await conductAuthorityActor(w.db.client(), req)).toEqual({
    ...actor,
    mfaVerified: true,
  });
  expect(
    await conductAuthorityActor(w.db.client(), {
      user: { ...req.user, actorSub: RECIPIENT },
    }),
  ).toMatchObject({ impersonated: true });
  expect(
    await conductAuthorityActor(w.db.client(), {
      user: { ...req.user, impersonationSessionId: uid(56) },
    }),
  ).toMatchObject({ impersonated: true });
  await expect(
    conductAuthorityActor(w.db.client(), { user: { sub: ACTOR } }),
  ).rejects.toThrow();
});
