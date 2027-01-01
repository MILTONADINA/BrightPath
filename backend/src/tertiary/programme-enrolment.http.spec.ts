import type { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { idempotencyKeyStore } from '../common/testing/idempotency-key-store.spec-helper';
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
import { TertiaryProgressionController } from './tertiary-progression.controller';
import { TertiaryProgressionService } from './tertiary-progression.service';
import { TertiaryClearanceService } from './tertiary-clearance.service';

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
  let capability = 'tertiary.enrolment.create';
  let tenantId = TENANT,
    held = true,
    impersonated = false,
    proven = true;
  const grants = jest.fn(({ where }) =>
    held &&
    where.tenant_id === TENANT &&
    (where.role || JSON.stringify(where).includes(capability))
      ? [{ id: 'grant', organization_id: SCHOOL, mfa_condition: 'NONE' }]
      : [],
  );
  let withdrawAfter = 0;
  let expired = false;
  const keys = idempotencyKeyStore();
  const store = new Proxy(w.prisma, {
    get(target, name) {
      if (name === 'idempotency_keys') return keys;
      if (name === '$transaction')
        return (work: (tx: object) => Promise<object>) =>
          target.$transaction(async (tx) => {
            if (withdrawAfter && --withdrawAfter === 0) held = false;
            return work(
              new Proxy(tx, {
                get(client, field) {
                  if (field === '$queryRaw' && expired)
                    return (q: { sql: string }) =>
                      q.sql.includes('auth.mfa_factors')
                        ? []
                        : [{ now: new Date() }];
                  if (field === 'access_grants') return { findMany: grants };
                  return Reflect.get(client, field);
                },
              }),
            );
          });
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
      TertiaryProgressionController,
    ],
    providers: [
      TertiaryEnrolmentService,
      TertiaryIdentifierService,
      TertiaryProgressionService,
      { provide: TertiaryClearanceService, useValue: {} },
      { provide: PrismaService, useValue: store },
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      { provide: AuditService, useValue: w.audit },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(ctx: ExecutionContext) {
        const req = ctx.switchToHttp().getRequest();
        req.user = {
          sub: ACTOR,
          sessionId: 'session-1',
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
    await http.post(base).send(body).expect(403);
    w.db.rows('students')[0].profile_id = SIBLING_SCHOOL;
    expect(w.db.rows('tertiary_enrolments')).toHaveLength(0);
    const keyed = () =>
      http.post(base).set('Idempotency-Key', 'idem-enrol-1').send(body);
    w.db.rows('tertiary_admission_cases')[0].status = 'OFFERED';
    await keyed().expect(409);
    w.db.rows('tertiary_admission_cases')[0].status = 'OFFER_ACCEPTED';
    expired = true;
    await keyed().expect(403);
    expired = false;
    const fee = w.db
      .rows('tertiary_policy_versions')
      .find((p) => p.policy_kind === 'fee')!;
    fee.status = 'retired';
    await keyed().expect(409);
    expect(JSON.stringify(w.db.auditCalls)).toContain('missing:fee');
    w.seedPolicy('fee');
    withdrawAfter = 1;
    await keyed().expect(403);
    expect(w.db.rows('tertiary_enrolments')).toHaveLength(0);
    expect(w.db.rows('student_program_enrollments')).toHaveLength(0);
    held = true;
    withdrawAfter = 2;
    await http.post(base).send(body).expect(403);
    expect(w.db.rows('tertiary_admission_identifiers')).toHaveLength(0);
    expect(w.db.rows('tertiary_admission_sequences')).toHaveLength(0);
    held = true;
    const result = await keyed().expect(201);
    held = false;
    await keyed().expect(403);
    held = true;
    proven = false;
    await keyed().expect(403);
    proven = true;
    expect((await keyed().expect(201)).body.id).toBe(result.body.id);
    expect(w.db.rows('student_program_enrollments')).toHaveLength(1);
    expect((await offers()).body.data).toEqual([]);
    const allocate = () =>
      http
        .post(`${base}/${result.body.id}/admission-identifier`)
        .set('Idempotency-Key', 'idem-alloc-1')
        .send({ organization_id: SCHOOL, intent_id: 'allocate-1' });
    expired = true;
    await keyed().expect(403);
    await allocate().expect(403);
    expired = false;
    withdrawAfter = 1;
    await allocate().expect(403);
    held = true;
    w.db.rows('students')[0].profile_id = ACTOR;
    await allocate().expect(403);
    w.db.rows('students')[0].profile_id = SIBLING_SCHOOL;
    w.db.rows('students')[0].organization_id = SIBLING_SCHOOL;
    await allocate().expect(409);
    w.db.rows('students')[0].organization_id = SCHOOL;
    await allocate().expect(200);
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
    w.seedPolicies(['grading', 'examination']);
    const rule = w.seedPolicy('standing');
    const progression = '/tertiary/progression-decisions';
    for (const discontinuing of [false, true]) {
      const path = discontinuing
        ? `${progression}/discontinuations`
        : progression;
      const decision = {
        organization_id: SCHOOL,
        learner_ref: learner,
        kind: discontinuing ? 'DISCONTINUATION' : 'PROBATION',
        outcome_code: discontinuing ? 'DISCONTINUED' : 'SUPPORT_INTERVAL',
        rule_version_id: rule.id,
        reason: 'Committee reviewed the calculated evidence',
        evidence: {
          calculation_version: 'calc-v7',
          calculated_value: '1.37',
          source_ref: 'calc-run-1',
        },
        intent_id: discontinuing ? 'leave-1' : 'standing-1',
      };
      const act = () => http.post(path).send(decision);
      await act().expect(403);
      capability = discontinuing
        ? 'tertiary.progression.discontinue'
        : 'tertiary.progression.decide';
      proven = false;
      await act().expect(403);
      proven = true;
      w.db.rows('students')[0].profile_id = ACTOR;
      await act().expect(403);
      w.db.rows('students')[0].profile_id = SIBLING_SCHOOL;
      withdrawAfter = 1;
      await act().expect(403);
      held = true;
      await act().expect(201);
      await act().expect(201);
    }
    expect(w.db.rows('tertiary_progression_decisions')).toHaveLength(2);
    expect(w.db.rows('student_program_enrollments')).toMatchObject([
      { status: 'withdrawn' },
    ]);
  } finally {
    await app.close();
  }
});
