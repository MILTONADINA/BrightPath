import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicPublicationReviewsController } from './academic-publication-reviews.controller';
import {
  allowAssignment,
  driveLifecycle,
  FakeAcademicDb,
  LEARNER_A,
  SCHOOL,
  seedSchool,
  TEACHER,
  TENANT,
} from './academic-publication.spec-helper';
import { GradeReviewService } from './grade-review.service';

/**
 * Preflight G1.6, one operation of the separation-of-duty decisions: the
 * catalogue entry `publication.grade.decide` (BP-GRADE-APPROVE-001) says "the
 * preparer of a grade cannot decide it". Real controller, school-capability
 * guard, actor admission and review service over the in-memory academic store;
 * authority comes from seeded role grants. Only the session guard is replaced.
 * This does not prove the G1.6 row: five census findings still await an owner
 * or school decision (docs/evidence/g1-6-decisions-20261218.md).
 */

import { academicAuthorityRows } from './academic-factor.spec-helper';
const OTHER_APPROVER = '77777777-7777-4777-8777-777777777779';

const signedIn: CanActivate = {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string>;
      user?: { sessionId: string; sub: string; tenant_id: string };
    }>();
    req.user = {
      sessionId: 'session-1',
      sub: req.headers['x-test-principal'],
      tenant_id: TENANT,
    };
    return true;
  },
};

function grant(principalId: string, role: string) {
  return {
    id: randomUUID(),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    scope_kind: 'SCHOOL',
    principal_id: principalId,
    role,
    status: 'ACTIVE',
    effective_from: new Date('2020-01-01T00:00:00Z'),
    effective_to: null,
  };
}

describe('issuer versus approver on the grade decision route', () => {
  afterEach(() => jest.restoreAllMocks());

  it('BP-GRADE-APPROVE-001 the preparer of a grade who also holds an approving grant is refused at the decision route with nothing appended, and another approver is admitted', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    Object.assign(db, {
      $queryRaw: async (query: { text: string }) =>
        academicAuthorityRows(query),
    });
    allowAssignment();
    db.tables.organizations = [
      {
        id: SCHOOL,
        tenant_id: TENANT,
        type: 'school',
        is_active: true,
        archived_at: null,
      },
    ];
    db.tables.profiles = [TEACHER, OTHER_APPROVER].map((id) => ({
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      school_id: null,
    }));
    db.tables.access_grants = [
      grant(TEACHER, 'teacher'),
      grant(TEACHER, 'school_administrator'),
      grant(OTHER_APPROVER, 'school_administrator'),
    ];
    db.tables.access_grant_revocations = [];
    const versionId = (await driveLifecycle(db, 'SUBMITTED'))[LEARNER_A];
    const versionsBefore = db.rows('grade_versions').length;

    const module = await Test.createTestingModule({
      controllers: [AcademicPublicationReviewsController],
      providers: [
        GradeReviewService,
        { provide: PrismaService, useValue: db.asPrisma() },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(signedIn)
      .compile();
    const app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
    const decide = (principalId: string) =>
      request(app.getHttpServer())
        .post(`/academic-publication/grades/${versionId}/decision`)
        .set('x-test-principal', principalId)
        .send({
          intent_id: randomUUID(),
          decision: 'APPROVE',
          reason: 'checked',
          conflict_declared: false,
        });

    try {
      const own = await decide(TEACHER);
      expect(own.status).toBe(403);
      expect(JSON.stringify(own.body)).toContain(
        'GRADE.APPROVAL.SELF_FORBIDDEN',
      );
      expect(db.rows('grade_reviews')).toHaveLength(0);
      expect(db.rows('grade_versions')).toHaveLength(versionsBefore);

      const other = await decide(OTHER_APPROVER);
      expect(other.status).toBe(201);
      expect(other.body).toMatchObject({ state: 'APPROVED' });
      expect(db.rows('grade_reviews')).toEqual([
        expect.objectContaining({
          reviewer_id: OTHER_APPROVER,
          outcome: 'APPROVE',
        }),
      ]);
    } finally {
      await app.close();
    }
  });
});
