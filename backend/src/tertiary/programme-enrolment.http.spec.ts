import type { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ProgrammeEnrolmentReadController } from './programme-enrolment-read.controller';
import { TertiaryEnrolmentController } from './tertiary-enrolment.controller';
import { TertiaryEnrolmentService } from './tertiary-enrolment.service';
import { TertiaryIdentifierService } from './tertiary-identifier.service';
import {
  makeWorld,
  TENANT,
  SCHOOL,
  ACTOR,
  SIBLING_SCHOOL,
  FOREIGN_TENANT,
} from './tertiary.spec-helper';
import { seedLearner, seedProgramme } from './programme-enrolment.spec-helper';
import { closeMembership } from './programme-membership.helper';

it('BM-348-AC1 opens offers, commits and allocates only under a stored school grant', async () => {
  const w = makeWorld();
  w.seedPolicies([
    'programme',
    'fee',
    'accommodation',
    'admission_number_format',
  ]);
  const offering = seedProgramme(w);
  const learner = seedLearner(w, 1);
  const row = w.db.seed('tertiary_admission_cases', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    offering_id: offering.id,
    applicant_ref: learner,
    applicant_user_id: null,
    status: 'OFFER_ACCEPTED',
    evidence_status: 'VALID',
  });
  let tenantId = TENANT,
    held = true,
    impersonated = false,
    proven = true;
  const grants = jest.fn(({ where }) =>
    held &&
    where.tenant_id === TENANT &&
    (where.role || JSON.stringify(where).includes('tertiary.enrolment.create'))
      ? [{ id: 'grant', organization_id: SCHOOL, mfa_condition: 'NONE' }]
      : [],
  );
  const store = new Proxy(w.prisma, {
    get(target, name) {
      if (name === 'access_grants') return { findMany: grants };
      if (name === 'access_grant_revocations') return { findMany: () => [] };
      if (name === 'organizations')
        return { findFirst: () => ({ id: SCHOOL }) };
      if (name === 'profiles')
        return { findFirst: () => ({ status: 'active', archived_at: null }) };
      if (
        name === 'then' ||
        name === 'onModuleInit' ||
        name === 'onModuleDestroy'
      )
        return undefined;
      return Reflect.get(target, name);
    },
  });
  const module = await Test.createTestingModule({
    controllers: [
      TertiaryEnrolmentController,
      ProgrammeEnrolmentReadController,
    ],
    providers: [
      TertiaryEnrolmentService,
      TertiaryIdentifierService,
      { provide: PrismaService, useValue: store },
      { provide: AuditService, useValue: w.audit },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(ctx: ExecutionContext) {
        const req = ctx.switchToHttp().getRequest();
        req.user = {
          sub: ACTOR,
          tenant_id: tenantId,
          actorSub: impersonated ? 'support' : undefined,
        };
        const snapshot = {
          kind: 'request',
          tenantId,
          subjectId: ACTOR,
          leafSchoolId: SCHOOL,
          userActive: true,
          tenantActive: true,
          subscriptionActive: true,
          revoked: false,
          assurance: 'aal2' as const,
          capabilities: new Set<string>(),
          takenAt: new Date().toISOString(),
          mfa: { sessionProven: proven },
        };
        attachSnapshot(req, snapshot);
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  await app.init();
  const http = request(app.getHttpServer());
  const base = '/tertiary/enrolments';
  const offers = () =>
    http.get(`${base}/offers`).query({ organization_id: SCHOOL });
  const body = {
    organization_id: SCHOOL,
    case_id: row.id,
    learner_ref: learner,
    intent_id: 'enrol-1',
  };
  try {
    impersonated = true;
    await offers().expect(403);
    expect(grants).not.toHaveBeenCalled();
    impersonated = false;
    held = false;
    await offers().expect(403);
    held = true;
    tenantId = FOREIGN_TENANT;
    await offers().expect(403);
    tenantId = TENANT;
    proven = false;
    await offers().expect(403);
    proven = true;
    await http
      .post(base)
      .send({ ...body, organization_id: SIBLING_SCHOOL })
      .expect(404);
    expect((await offers().expect(200)).body.data).toMatchObject([
      { learner: 'Test Learner', programme: 'Test programme' },
    ]);
    await http
      .post(base)
      .send({ ...body, learner_ref: SIBLING_SCHOOL })
      .expect(409);
    row.applicant_user_id = ACTOR;
    w.db.rows('students')[0].profile_id = ACTOR;
    await http.post(base).send(body).expect(403);
    row.applicant_user_id = null;
    w.db.rows('students')[0].profile_id = null;
    expect(w.db.rows('tertiary_enrolments')).toHaveLength(0);
    const result = await http.post(base).send(body).expect(201);
    expect((await offers()).body.data).toEqual([]);
    const allocated = await http
      .post(`${base}/${result.body.id}/admission-identifier`)
      .send({ organization_id: SCHOOL, intent_id: 'allocate-1' })
      .expect(200);
    expect(allocated.body.admission_number).toBeTruthy();
    const list = await http
      .get(base)
      .query({ organization_id: SCHOOL })
      .expect(200);
    expect(list.body.data).toMatchObject([
      {
        admission_number: allocated.body.admission_number,
        learner_ref: learner,
      },
    ]);
    await w.prisma.$transaction((tx) =>
      closeMembership(tx, w.ctx, learner, new Date()),
    );
    expect(w.db.rows('student_program_enrollments')).toMatchObject([
      { status: 'withdrawn' },
    ]);
  } finally {
    await app.close();
  }
});
