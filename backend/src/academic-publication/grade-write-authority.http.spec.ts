import { ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Request, Response, NextFunction } from 'express';
import request from 'supertest';
import { AssessmentsReadController } from '../assessments/assessments-read.controller';
import { AssessmentsService } from '../assessments/assessments.service';
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PurposeElevationInterceptor } from '../auth/web-credentials/purpose-elevation.interceptor';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { idempotencyKeyStore } from '../common/testing/idempotency-key-store.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicPublicationReviewsController } from './academic-publication-reviews.controller';
import { AcademicPublicationPublicationController } from './academic-publication-publication.controller';
import { GradeCorrectionService } from './grade-correction.service';
import { GradePublicationService } from './grade-publication.service';
import { GradeReviewService } from './grade-review.service';
import {
  FakeAcademicDb,
  LEARNER_A,
  REVIEWER,
  SCHOOL,
  TENANT,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';

async function fixture(action: 'decision' | 'publication') {
  const db = new FakeAcademicDb();
  seedSchool(db);
  const assignment = allowAssignment();
  const ids = await driveLifecycle(
    db,
    action === 'decision' ? 'SUBMITTED' : 'APPROVED',
  );
  assignment.mockRestore();
  const grant = {
    id: uuid(),
    role: 'school_administrator',
    scope_kind: 'SCHOOL',
    principal_id: REVIEWER,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    status: 'ACTIVE',
    effective_from: new Date(0),
    effective_to: null,
  };
  db.tables.access_grants = [grant];
  db.tables.organizations = [
    { id: SCHOOL, tenant_id: TENANT, type: 'school', is_active: true },
  ];
  db.tables.profiles = [
    { id: REVIEWER, tenant_id: TENANT, organization_id: SCHOOL },
  ];
  Object.assign(db, {
    $queryRaw: (query: { text: string }) =>
      Promise.resolve(
        query.text.includes('auth_mfa_elevations')
          ? [
              {
                factor_id: 'factor-1',
                elevated_at: new Date(),
                principal_epoch: 1,
              },
            ]
          : [{ epoch_ms: Date.now(), isolation: 'read committed' }],
      ),
  });
  const idem = idempotencyKeyStore();
  Object.assign(db, { idempotency_keys: idem });
  const prisma = db.asPrisma();
  const mod = await Test.createTestingModule({
    controllers: [
      AcademicPublicationReviewsController,
      AcademicPublicationPublicationController,
      AssessmentsReadController,
    ],
    providers: [
      GradeReviewService,
      GradePublicationService,
      GradeCorrectionService,
      {
        provide: AssessmentsService,
        useValue: new AssessmentsService(prisma, {} as never),
      },
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = mod.createNestApplication();
  const reflector = new Reflector();
  app.use((req: Request, _res: Response, next: NextFunction) => {
    const proven = !req.headers['x-proof'];
    Object.assign(req, {
      user: {
        sub: REVIEWER,
        tenant_id: TENANT,
        sessionId: 'session-1',
        ...(req.headers['x-support']
          ? { actorSub: uuid(), impersonationSessionId: 'support' }
          : {}),
      },
    });
    const snapshot = {
      kind: 'request',
      subjectId: REVIEWER,
      tenantId: TENANT,
      principalTenantId: TENANT,
      profile: {
        status: 'active',
        found: true,
        tenantId: TENANT,
        organizationId: SCHOOL,
      },
      tenantState: { found: true, inactive: false },
      leafSchoolId: SCHOOL,
      userActive: true,
      tenantActive: true,
      subscriptionActive: true,
      assurance: proven ? ('aal2' as const) : ('aal1' as const),
      revoked: false,
      capabilities: new Set<string>(),
      takenAt: new Date().toISOString(),
      roleRows: db.rows('user_roles'),
      mfa: {
        sessionProven: proven,
        grantRequiresMfa: true,
        factor: proven ? { verifiedAtMs: Date.now() } : null,
      },
    };
    attachSnapshot(req, snapshot);
    next();
  });
  app.useGlobalGuards(
    new ReleaseAdmissionGuard(reflector),
    new MfaPolicyGuard(reflector, prisma),
  );
  app.useGlobalInterceptors(
    new PurposeElevationInterceptor(),
    new IdempotencyInterceptor(prisma),
  );
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.init();
  const http = request(app.getHttpServer());
  const body = {
    intent_id: uuid(),
    ...(action === 'decision'
      ? { decision: 'APPROVE', reason: 'Checked', conflict_declared: false }
      : { audience: 'AUTHORIZED_STAFF' }),
  };
  const send = () =>
    http
      .post(`/academic-publication/grades/${ids[LEARNER_A]}/${action}`)
      .set('Idempotency-Key', body.intent_id)
      .send(body);
  return { app, db, grant, send, body, http, idem };
}

describe.each(['decision', 'publication'] as const)(
  'J051/J052 %s',
  (action) => {
    let f: Awaited<ReturnType<typeof fixture>>;
    beforeEach(async () => {
      f = await fixture(action);
    });
    afterEach(async () => {
      await f.app.close();
    });

    it('AC1 refuses revocation at transaction entry, releases the key and refuses revoked replay', async () => {
      const { db, grant, send } = f;
      const count = db.rows('grade_versions').length;
      const transaction = db.$transaction.bind(db);
      jest.spyOn(db, '$transaction').mockImplementationOnce((run) => {
        db.tables.access_grant_revocations = [
          { tenant_id: TENANT, grant_id: grant.id },
        ];
        return transaction(run);
      });
      await send().expect(403);
      expect(db.rows('grade_versions')).toHaveLength(count);
      db.tables.access_grant_revocations = [];
      await send().expect(201);
      await send().expect(201);
      // The guard passed but the grant ends while the stored reply is being loaded.
      jest.spyOn(db, '$transaction').mockImplementationOnce((run) => {
        db.tables.access_grant_revocations = [
          { tenant_id: TENANT, grant_id: grant.id },
        ];
        return transaction(run);
      });
      await send().expect(403);
      db.tables.access_grant_revocations = [
        { tenant_id: TENANT, grant_id: grant.id },
      ];
      await send().expect(403);
      expect(db.rows('grade_versions')).toHaveLength(count + 1);
    });

    it('AC1 refuses a session whose elevation expired during the grant lock', async () => {
      const { db, send } = f;
      const lock = jest.spyOn(db.asPrisma(), '$executeRaw');
      const raw = jest.spyOn(db.asPrisma(), '$queryRaw');
      raw.mockResolvedValueOnce([
        { epoch_ms: Date.now(), isolation: 'read committed' },
      ]);
      raw.mockResolvedValueOnce([]);
      const result = await send().expect(403);
      expect(lock.mock.calls[0][0]).toMatchObject({
        values: [`access-role-grants:${TENANT}:${SCHOOL}`],
      });
      expect(lock.mock.invocationCallOrder[0]).toBeLessThan(
        raw.mock.invocationCallOrder[0],
      );
      expect(result.body).toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
      await send().expect(201);
    });

    it('AC1 refuses support, foreign, sibling and label-only callers', async () => {
      await f.send().set('x-support', 'yes').expect(403);
      f.db.tables.access_grants = [{ ...f.grant, tenant_id: uuid() }];
      await f.send().expect(403);
      f.db.tables.access_grants = [{ ...f.grant, organization_id: uuid() }];
      await f.send().expect(403);
      f.db.tables.access_grants = [];
      f.db.tables.user_roles = [
        {
          user_id: REVIEWER,
          role: 'admin',
          tenant_id: TENANT,
          organization_id: SCHOOL,
        },
      ];
      await f.send().expect(403);
      await f.http.get('/assessments?publication=publish').expect(403);
    });

    it('AC1 asks for step-up before the write and replay', async () => {
      for (const proof of ['missing', 'expired']) {
        const result = await f.send().set('x-proof', proof).expect(403);
        expect(result.body).toMatchObject({
          code: 'SECURITY.STEP_UP.REQUIRED',
        });
        await f.send().expect(201);
      }
    });

    it('AC1 releases the key when the preparer cannot act', async () => {
      const drafts = f.db
        .rows('grade_versions')
        .filter((row) => row.state === 'DRAFT');
      const author = drafts[0].acted_by;
      drafts[0].acted_by = REVIEWER;
      await f.send().expect(403);
      f.db
        .rows('grade_versions')
        .filter((row) => row.state === 'DRAFT')[0].acted_by = author;
      await f.send().expect(201);
    });

    it('AC1 releases pre-write conflict and stale refusals', async () => {
      if (action === 'decision') {
        Object.assign(f.body, { conflict_declared: true });
        await f.send().expect(403);
        Object.assign(f.body, { conflict_declared: false });
      }
      await f.send().expect(201);
      f.body.intent_id = uuid();
      const stale = await f.send().expect(409);
      expect((await f.send().expect(409)).body).toEqual(stale.body);
    });
  },
);
