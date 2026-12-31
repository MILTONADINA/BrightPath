/**
 * Feature 01 FR-021-AC-004 (J051), over HTTP: the two reads behind the
 * approver's "Submitted grades" section, with the real controllers, the real
 * guards and services, and a person who holds only stored access grants (no
 * user_roles row). Only the identity step is a stand-in.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request = require('supertest');
import { AssessmentsReadController } from '../assessments/assessments-read.controller';
import { AssessmentsService } from '../assessments/assessments.service';
import {
  ADMIN,
  SCHOOL_A,
  SCHOOL_A2,
  STAFF,
  TENANT_A,
  grantStoreFake,
  seedGrant,
  table,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicPublicationReadsController } from './academic-publication-reads.controller';
import { GradePublishedReadService } from './grade-published-read.service';
import { GradeReviewQueueService } from './grade-review-queue.service';

const DEFINITION = '33333333-3333-4333-8333-333333333333';
const LEARNER = '44444444-4444-4444-8444-444444444444';
const QUEUE = '/academic-publication/grades/review-queue';

const version = (organization: string) => ({
  id: 'version-1',
  tenant_id: TENANT_A,
  organization_id: organization,
  assessment_id: DEFINITION,
  learner_id: LEARNER,
  version: 2,
  state: 'SUBMITTED',
  source: 'PORTAL',
  value: new Prisma.Decimal('12'),
  max_value: new Prisma.Decimal('20'),
  base_version: 1,
  supersedes_version_id: null,
  correction_of_version_id: null,
  appeal_id: null,
  reason: null,
  acted_by: STAFF,
  acted_at: new Date('2026-11-01T08:00:00Z'),
});

/** `school` is where the assessment and its submitted version are stored. */
async function appOver(principal: string, school = SCHOOL_A) {
  const db = grantStoreFake();
  seedGrant(db, {
    principal_id: ADMIN,
    effective_from: new Date(Date.now() - 3_600_000),
  });
  db.profiles.rows.forEach((row) => (row.organization_id = SCHOOL_A));
  const scoped = { tenant_id: TENANT_A, organization_id: school };
  const rows = [version(school)];
  const listAssessments = jest.fn(() => Promise.resolve([]));
  const prisma = Object.assign(db, {
    user_roles: table([], []),
    assessments: {
      findMany: listAssessments,
      findFirst: () => Promise.resolve(null),
      count: () => Promise.resolve(0),
    },
    // What the real RolesGuard reads to find that this person has no label.
    tenants: table([{ id: TENANT_A, status: 'active', is_active: true }], []),
    tenant_security_settings: table([], []),
    public_users: table(
      [ADMIN, STAFF].map((id) => ({
        id,
        tenant_id: TENANT_A,
        status: 'active',
        is_active: true,
      })),
      [],
    ),
    // FR-021: the list reads definitions with their versions relation.
    assessment_definitions: table(
      [{ id: DEFINITION, ...scoped, assessment_definition_versions: [] }],
      [],
    ),
    assessment_definition_versions: table(
      [{ definition_id: DEFINITION, max_score: '20', version: 1, ...scoped }],
      [],
    ),
    academic_publication_policies: { findFirst: () => Promise.resolve(null) },
    grade_versions: {
      // The selection is raw SQL; hydration and the preparer read come here.
      findMany: ({ where }: { where: { acted_by?: string } }) =>
        Promise.resolve(where.acted_by ? [] : rows),
    },
    grade_reviews: { findMany: () => Promise.resolve([]) },
    // Bound values carry the tenant and school predicate of the selection.
    $queryRaw: jest.fn((query: Prisma.Sql) =>
      Promise.resolve(
        rows.filter(
          (row) =>
            query.values.includes(row.tenant_id) &&
            query.values.includes(row.organization_id),
        ),
      ),
    ),
  });
  const moduleRef = await Test.createTestingModule({
    controllers: [
      AcademicPublicationReadsController,
      AssessmentsReadController,
    ],
    providers: [
      GradeReviewQueueService,
      AssessmentsService,
      { provide: GradePublishedReadService, useValue: {} },
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: principal,
          tenant_id: TENANT_A,
        };
        return true;
      },
    })
    .compile();
  const app: INestApplication = moduleRef.createNestApplication();
  await app.init();
  const get = (path: string) => request(app.getHttpServer() as never).get(path);
  return { app, get, listAssessments };
}

describe('BP-GRADE-APPROVE-001 FR-021-AC-004 the approver reads over the real routes', () => {
  it('admits a grant-only holder to the review queue and the assessment list of their school', async () => {
    const { app, get, listAssessments } = await appOver(ADMIN);
    const queue = await get(QUEUE).query({ assessment_id: DEFINITION });
    expect(queue.status).toBe(200);
    expect((queue.body as { items: unknown[] }).items).toHaveLength(1);
    expect((await get('/assessments')).status).toBe(200);
    expect(listAssessments).toHaveBeenCalled();
    await app.close();
  });

  it('refuses a person without the grant on both reads', async () => {
    const { app, get, listAssessments } = await appOver(STAFF);
    expect((await get(QUEUE).query({ assessment_id: DEFINITION })).status).toBe(
      403,
    );
    expect((await get('/assessments')).status).toBe(403);
    expect(listAssessments).not.toHaveBeenCalled();
    await app.close();
  });

  it('never opens the queue of an assessment stored in another school', async () => {
    const { app, get } = await appOver(ADMIN, SCHOOL_A2);
    expect((await get(QUEUE).query({ assessment_id: DEFINITION })).status).toBe(
      404,
    );
    await app.close();
  });
});
