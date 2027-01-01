import { APP_INTERCEPTOR } from '@nestjs/core';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { idempotencyKeyStore } from '../common/testing/idempotency-key-store.spec-helper';
import { TertiaryAdmissionReadController } from './tertiary-admission-read.controller';
import { TertiaryAdmissionReadService } from './tertiary-admission-read.service';
import type { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryAdmissionController } from './tertiary-admission.controller';
import { TertiaryAdmissionService } from './tertiary-admission.service';
import { TertiaryAdmissionDecisionService } from './tertiary-admission-decision.service';
import { TertiaryOfferResponseService } from './tertiary-offer-response.service';
import { TertiaryProgrammeController } from './tertiary-programme.controller';
import { TertiaryProgrammeService } from './tertiary-programme.service';
import { TertiaryPolicyController } from './tertiary-policy.controller';
import { TertiaryPolicyService } from './tertiary-policy.service';
import {
  ACTOR,
  makeWorld,
  POLICY_BODIES,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
} from './tertiary.spec-helper';
import { seedLearner } from './programme-enrolment.spec-helper';

it('J094-AC7 only the named duty admits each prerequisite up to an accepted offer', async () => {
  const w = makeWorld();
  const learner = seedLearner(w, 1);
  let duty = '';
  let proven = true;
  let withdrawn = false;
  let expired = false;
  const keys = idempotencyKeyStore();
  let tenant = TENANT;
  let support = false;
  const store = new Proxy(w.prisma, {
    get(target, field): unknown {
      if (field === 'idempotency_keys') return keys;
      if (field === '$transaction')
        return (work: (tx: object) => Promise<object>) =>
          target.$transaction((tx) =>
            work(
              new Proxy(tx, {
                get(client, key): unknown {
                  if (key === '$queryRaw' && expired)
                    return (q: { sql: string }) =>
                      q.sql.includes('auth.mfa_factors')
                        ? []
                        : [{ now: new Date() }];
                  if (key === 'access_grants')
                    return withdrawn
                      ? { findMany: () => [] }
                      : store.access_grants;
                  return Reflect.get(client, key);
                },
              }),
            ),
          );
      if (field === 'access_grants')
        return {
          findMany: ({ where }: { where: Record<string, unknown> }) =>
            duty &&
            where.tenant_id === TENANT &&
            (where.role || JSON.stringify(where).includes(duty))
              ? [
                  {
                    id: 'grant',
                    organization_id: SCHOOL,
                    mfa_condition: 'NONE',
                  },
                ]
              : [],
        };
      if (field === 'access_grant_revocations') return { findMany: () => [] };
      if (field === 'organizations')
        return { findFirst: () => ({ id: SCHOOL }) };
      if (field === 'profiles')
        return { findFirst: () => ({ status: 'active', archived_at: null }) };
      if (field === 'then') return undefined;
      return Reflect.get(target, field);
    },
  });
  const module = await Test.createTestingModule({
    controllers: [
      TertiaryPolicyController,
      TertiaryProgrammeController,
      TertiaryAdmissionController,
      TertiaryAdmissionReadController,
    ],
    providers: [
      TertiaryPolicyService,
      TertiaryProgrammeService,
      TertiaryAdmissionService,
      TertiaryAdmissionReadService,
      TertiaryAdmissionDecisionService,
      TertiaryOfferResponseService,
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      { provide: PrismaService, useValue: store },
      { provide: AuditService, useValue: w.audit },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest();
        req.user = {
          sub: ACTOR,
          sessionId: 'session-1',
          tenant_id: tenant,
          actorSub: support ? 'support' : undefined,
        };
        const snapshot = {
          kind: 'request',
          subjectId: ACTOR,
          tenantId: tenant,
          leafSchoolId: SCHOOL,
          userActive: true,
          tenantActive: true,
          subscriptionActive: true,
          assurance: 'aal2' as const,
          revoked: false,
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
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.init();
  const http = request(app.getHttpServer());
  const write = async (path: string, operation: string, data: object) => {
    const post = (school = SCHOOL) =>
      http.post(`/tertiary/${path}`).send({ organization_id: school, ...data });
    duty = '';
    await post().expect(403);
    duty = `tertiary.${operation}`;
    support = true;
    await post().expect(403);
    support = false;
    tenant = SIBLING_SCHOOL;
    await post().expect(403);
    tenant = TENANT;
    await post(SIBLING_SCHOOL).expect(404);
    if (operation !== 'application.review') {
      proven = false;
      await post().expect(403);
      proven = true;
    }
    const keyed = () => post().set('Idempotency-Key', `idem-${operation}`);
    if (operation !== 'application.review') {
      expired = true;
      await keyed().expect(403);
      expired = false;
    }
    withdrawn = true;
    await keyed().expect(403);
    await post().expect(403);
    withdrawn = false;
    if (operation === 'application.review' || operation === 'offer.respond') {
      const path = `/tertiary/admissions/cases`;
      const read = (endpoint: string) =>
        http.get(endpoint).query({ organization_id: SCHOOL });
      const id = w.db.rows('tertiary_admission_cases')[0].id;
      const packet = `/tertiary/applications/${id}/packet`;
      const offer = `${path}/${id}/offer`;
      if (operation === 'application.review') await read(path).expect(200);
      else await read(offer).expect(200);
      for (const link of [null, ACTOR]) {
        w.db.rows('tertiary_admission_cases')[0].applicant_user_id = link;
        w.db.rows('students')[0].profile_id = ACTOR;
        if (operation === 'application.review')
          expect((await read(packet).expect(200)).body).toMatchObject({
            reviewer_conflicted: true,
            evidence: [],
          });
        else await read(offer).expect(403);
        await post().expect(403);
      }
      w.db.rows('tertiary_admission_cases')[0].applicant_user_id = null;
      w.db.rows('students')[0].profile_id = null;
      if (operation === 'application.review') {
        await read(packet).expect(200);
        await post().expect(409);
      }
      w.db.rows('students')[0].profile_id = SIBLING_SCHOOL;
      w.db.seed('learner_relationships', {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        learner_id: learner,
        party_id: ACTOR,
        party_type: 'principal',
      });
      await keyed().expect(403);
      w.db.rows('learner_relationships').pop();
    }
    const result = await keyed().expect(201);
    withdrawn = true;
    await keyed().expect(403);
    withdrawn = false;
    expect((await keyed().expect(201)).body.id).toBe(result.body.id);
    expect((await post().expect(201)).body.id).toBe(result.body.id);
    return result.body.id as string;
  };
  try {
    w.seedPolicy('qualification');
    const programme = await write('policies', 'policy.publish', {
      policy_kind: 'programme',
      body: POLICY_BODIES.programme,
      intent_id: 'policy-1',
    });
    const offering = await write('programme-offerings', 'programme.publish', {
      programme_ref: 'programme',
      title: 'Programme',
      audience: 'group',
      published_from: '2026-01-01T00:00:00Z',
      intent_id: 'offering-1',
    });
    const application = await write('applications', 'application.submit', {
      offering_id: offering,
      applicant_ref: learner,
      intent_id: 'application-1',
      evidence: [
        {
          evidence_id: 'ev-1',
          kind: 'certificate',
          sha256: '0'.repeat(64),
          fields: { issuer: 'Board' },
        },
      ],
    });
    const decision = await write(
      `applications/${application}/decisions`,
      'application.review',
      {
        base_version: 1,
        outcome: 'OFFER',
        reason: 'Meets published criteria',
        criteria_version_id: programme,
        reviewed_evidence_ids: ['ev-1'],
        intent_id: 'decision-1',
      },
    );
    await write(`offers/${decision}/responses`, 'offer.respond', {
      applicant_ref: learner,
      response: 'ACCEPT',
      offer_version: 1,
      intent_id: 'response-1',
    });
    expect(w.db.rows('tertiary_admission_cases')).toMatchObject([
      { status: 'OFFER_ACCEPTED' },
    ]);
  } finally {
    await app.close();
  }
});
