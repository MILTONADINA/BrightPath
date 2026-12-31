import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  DenyAllLmsCapabilityGrants,
  LMS_ASSIGNMENT_MODEL_CAPABILITIES,
  LMS_CAPABILITY_GRANT_SOURCE,
} from '../common/capabilities/lms-assignment-model.capabilities';
import { LmsAssignmentModelController } from './lms-assignment-model.controller';
import { LmsAssignmentAuditController } from './lms-assignment-audit.controller';
import { LmsSubmissionsController } from './lms-submissions.controller';
import { LmsAssignmentPublishService } from './lms-assignment-publish.service';
import { LmsAssignmentExtensionService } from './lms-assignment-extension.service';
import { LmsAssignmentAuditService } from './lms-assignment-audit.service';
import { LmsLatenessConsequenceService } from './lms-lateness-consequence.service';
import { LmsAttemptSubmitService } from './lms-attempt-submit.service';
import { LmsAttemptLifecycleService } from './lms-attempt-lifecycle.service';
import { LmsAttemptWithdrawService } from './lms-attempt-withdraw.service';
import {
  LMS_ASSIGNMENT_MODEL_CAPABILITY_KEY,
  LmsAssignmentModelCapabilityGuard,
} from './lms-assignment-model-capability.guard';
import { requireIdempotencyKey } from './lms-idempotency-header.helper';
import { assertFilePurposesEnabled } from './lms-assignment-file-profile';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const INTENT = '33333333-3333-4333-8333-333333333333';

const services = {
  publish: { publish: jest.fn().mockResolvedValue({ ok: 'publish' }) },
  extend: { extend: jest.fn().mockResolvedValue({ ok: 'extend' }) },
  audit: {
    versions: jest.fn().mockResolvedValue({ ok: 'versions' }),
    lateness: jest.fn().mockResolvedValue({ ok: 'lateness' }),
  },
  consequence: { decide: jest.fn().mockResolvedValue({ ok: 'decide' }) },
  submit: { submit: jest.fn().mockResolvedValue({ ok: 'submit' }) },
  lifecycle: { createDraft: jest.fn().mockResolvedValue({ ok: 'draft' }) },
  withdraw: { withdraw: jest.fn().mockResolvedValue({ ok: 'withdraw' }) },
};

async function buildApp(grants: object): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [
      LmsAssignmentModelController,
      LmsAssignmentAuditController,
      LmsSubmissionsController,
    ],
    providers: [
      // US-66.1 / FR-001: the release-profile projection enables the
      // 'assessment' LMS capability for this tenant, so the outer
      // LmsCapabilityGuard admits and the assignment-model capability guard
      // under test decides.
      {
        provide: PrismaService,
        useValue: {
          // FR-008: the guard asks the school of the assignment named.
          lms_assignments: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ organization_id: 'school-1' }),
          },
          lms_capability_profile: {
            findMany: jest.fn().mockResolvedValue([
              {
                capability: 'assessment',
                enabled: true,
                outcome_id: 'outcome-1',
              },
            ]),
          },
        },
      },
      LmsAssignmentModelCapabilityGuard,
      { provide: LMS_CAPABILITY_GRANT_SOURCE, useValue: grants },
      { provide: LmsAssignmentPublishService, useValue: services.publish },
      { provide: LmsAssignmentExtensionService, useValue: services.extend },
      { provide: LmsAssignmentAuditService, useValue: services.audit },
      {
        provide: LmsLatenessConsequenceService,
        useValue: services.consequence,
      },
      { provide: LmsAttemptSubmitService, useValue: services.submit },
      { provide: LmsAttemptLifecycleService, useValue: services.lifecycle },
      { provide: LmsAttemptWithdrawService, useValue: services.withdraw },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (ctx: ExecutionContext) => {
        const req = ctx.switchToHttp().getRequest();
        req.user = { sub: 'user-1', tenant_id: 'tenant-1' };
        req.tenantId = 'tenant-1';
        req.authorizedRoleRows = [{ role: 'admin', organization_id: null }];
        return true;
      },
    })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return app;
}

const publishBody = { intent_id: INTENT, base_version: 1 };
const KEY = { 'Idempotency-Key': 'idem-model-1' };

describe('BPB-LMS-ASSIGNMENT-MODEL D4 joined journey', () => {
  afterEach(() => jest.clearAllMocks());

  describe('deny-by-default capabilities (OWNER-GRANT-001 undecided)', () => {
    let app: INestApplication;
    beforeAll(async () => {
      app = await buildApp(new DenyAllLmsCapabilityGrants());
    });
    afterAll(() => app.close());

    it.each([
      ['POST', `/lms/assignments/${A}/publish`, publishBody],
      [
        'POST',
        `/lms/assignments/${A}/extensions`,
        { ...publishBody, kind: 'extension', reason: 'r' },
      ],
      ['GET', `/lms/assignments/${A}/attempts/${B}/versions`, undefined],
      ['GET', `/lms/assignments/${A}/lateness`, undefined],
      [
        'POST',
        `/lms/assignments/${A}/lateness/${B}/consequence`,
        { intent_id: INTENT, decision: 'none', reason: 'r' },
      ],
      ['POST', `/lms/assignments/${A}/attempts`, { intent_id: INTENT }],
      [
        'POST',
        `/lms/assignments/${A}/attempts/${B}/withdraw`,
        { intent_id: INTENT, reason: 'r' },
      ],
    ])(
      '%s %s is refused with LMS_CAPABILITY_DENIED and reaches no service',
      async (method, url, body) => {
        const call =
          method === 'GET'
            ? request(app.getHttpServer()).get(url)
            : request(app.getHttpServer()).post(url).set(KEY).send(body);
        const res = await call;
        expect(res.status).toBe(403);
        expect(res.body.code ?? res.body.message?.code).toBe(
          'LMS_CAPABILITY_DENIED',
        );
        for (const service of Object.values(services)) {
          for (const fn of Object.values(service))
            expect(fn).not.toHaveBeenCalled();
        }
      },
    );

    it('a role label grants nothing: the learner submit route needs only the student role and delegates', async () => {
      const res = await request(app.getHttpServer())
        .post(`/lms/assignments/${A}/submit`)
        .set(KEY)
        .send({ intent_id: INTENT, text: 'hello' });
      expect(res.status).toBe(201);
      expect(services.submit.submit).toHaveBeenCalledWith(
        'user-1',
        A,
        expect.objectContaining({ intent_id: INTENT, text: 'hello' }),
        'idem-model-1',
      );
    });
  });

  describe('with an exact grant', () => {
    let app: INestApplication;
    const granted = new Set<string>();
    beforeAll(async () => {
      app = await buildApp({
        has: jest.fn(
          async (q: {
            capability: string;
            tenantId: string;
            userId: string;
          }) => {
            expect(q).toMatchObject({ tenantId: 'tenant-1', userId: 'user-1' });
            return granted.has(q.capability);
          },
        ),
      });
    });
    afterAll(() => app.close());
    beforeEach(() => granted.clear());

    it('a grant of one capability does not open another', async () => {
      granted.add(LMS_ASSIGNMENT_MODEL_CAPABILITIES.EXTEND);
      const denied = await request(app.getHttpServer())
        .post(`/lms/assignments/${A}/publish`)
        .set(KEY)
        .send(publishBody);
      expect(denied.status).toBe(403);
      expect(services.publish.publish).not.toHaveBeenCalled();
    });

    it('publish with the exact grant passes the principal, the id, the body and the role rows to the service', async () => {
      granted.add(LMS_ASSIGNMENT_MODEL_CAPABILITIES.PUBLISH);
      const res = await request(app.getHttpServer())
        .post(`/lms/assignments/${A}/publish`)
        .set(KEY)
        .send(publishBody);
      expect(res.status).toBe(200);
      expect(services.publish.publish).toHaveBeenCalledWith(
        'user-1',
        A,
        expect.objectContaining(publishBody),
        [{ role: 'admin', organization_id: null }],
      );
    });

    it('an effectful mutation without an Idempotency-Key is refused before the service runs', async () => {
      granted.add(LMS_ASSIGNMENT_MODEL_CAPABILITIES.PUBLISH);
      const res = await request(app.getHttpServer())
        .post(`/lms/assignments/${A}/publish`)
        .send(publishBody);
      expect(res.status).toBe(400);
      expect(services.publish.publish).not.toHaveBeenCalled();
      const submit = await request(app.getHttpServer())
        .post(`/lms/assignments/${A}/submit`)
        .send({ intent_id: INTENT, text: 'x' });
      expect(submit.status).toBe(400);
      expect(services.submit.submit).not.toHaveBeenCalled();
    });

    it('request bodies are whitelisted: an unknown field, a JSON-number score and a non-uuid intent are refused', async () => {
      granted.add(LMS_ASSIGNMENT_MODEL_CAPABILITIES.PUBLISH);
      for (const body of [
        { ...publishBody, late_penalty_percent: 10 },
        { ...publishBody, max_score: 100 },
        { ...publishBody, intent_id: 'not-a-uuid' },
        { ...publishBody, base_version: 0 },
      ]) {
        const res = await request(app.getHttpServer())
          .post(`/lms/assignments/${A}/publish`)
          .set(KEY)
          .send(body);
        expect(res.status).toBe(400);
      }
      expect(services.publish.publish).not.toHaveBeenCalled();
    });

    it('list reads are keyset-paginated: a limit above 100 is refused at the boundary', async () => {
      granted.add(LMS_ASSIGNMENT_MODEL_CAPABILITIES.LATENESS_READ);
      const bad = await request(app.getHttpServer()).get(
        `/lms/assignments/${A}/lateness?limit=101`,
      );
      expect(bad.status).toBe(400);
      const ok = await request(app.getHttpServer()).get(
        `/lms/assignments/${A}/lateness?limit=100`,
      );
      expect(ok.status).toBe(200);
      expect(services.audit.lateness).toHaveBeenCalledWith(
        'user-1',
        A,
        expect.objectContaining({ limit: 100 }),
        [{ role: 'admin', organization_id: null }],
      );
    });
  });

  it('every capability-guarded handler carries its capability annotation', () => {
    const reflector = new Reflector();
    const handlers: Array<[object, string, string]> = [
      [
        LmsAssignmentModelController.prototype,
        'publish',
        LMS_ASSIGNMENT_MODEL_CAPABILITIES.PUBLISH,
      ],
      [
        LmsAssignmentModelController.prototype,
        'extend',
        LMS_ASSIGNMENT_MODEL_CAPABILITIES.EXTEND,
      ],
      [
        LmsAssignmentAuditController.prototype,
        'versions',
        LMS_ASSIGNMENT_MODEL_CAPABILITIES.ATTEMPT_AUDIT_READ,
      ],
      [
        LmsAssignmentAuditController.prototype,
        'lateness',
        LMS_ASSIGNMENT_MODEL_CAPABILITIES.LATENESS_READ,
      ],
      [
        LmsAssignmentAuditController.prototype,
        'decide',
        LMS_ASSIGNMENT_MODEL_CAPABILITIES.LATENESS_DECIDE,
      ],
      [
        LmsSubmissionsController.prototype,
        'createAttempt',
        LMS_ASSIGNMENT_MODEL_CAPABILITIES.ATTEMPT_CREATE,
      ],
      [
        LmsSubmissionsController.prototype,
        'withdraw',
        LMS_ASSIGNMENT_MODEL_CAPABILITIES.ATTEMPT_WITHDRAW,
      ],
    ];
    for (const [proto, name, capability] of handlers) {
      const fn = (proto as Record<string, unknown>)[name] as object;
      expect(reflector.get(LMS_ASSIGNMENT_MODEL_CAPABILITY_KEY, fn)).toBe(
        capability,
      );
    }
  });
});

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  it('requireIdempotencyKey reads the standard and legacy headers and refuses a missing or oversized one', () => {
    expect(requireIdempotencyKey({ 'idempotency-key': ' k1 ' })).toBe('k1');
    expect(requireIdempotencyKey({ 'x-idempotency-key': ['k2'] })).toBe('k2');
    expect(() => requireIdempotencyKey({})).toThrow();
    expect(() => requireIdempotencyKey(undefined)).toThrow();
    expect(() =>
      requireIdempotencyKey({ 'idempotency-key': 'x'.repeat(256) }),
    ).toThrow();
  });

  it('US-65.3: the file purposes are dormant by default and answer the single registered disabled-operation response', () => {
    let error: any;
    try {
      assertFilePurposesEnabled();
    } catch (e) {
      error = e;
    }
    expect(error).toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
    expect(error.getStatus()).toBe(404);
    expect(() =>
      assertFilePurposesEnabled({ filePurposesEnabled: true }),
    ).not.toThrow();
  });
});
