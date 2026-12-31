import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  STAFF,
  STAFF_2,
  table,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicAssessmentAssignmentsController } from './academic-assessment-assignments.controller';
import { AssessmentAssignmentsService } from './assessment-assignments.service';

/**
 * BP-GRADE-DRAFT-001: grade entry offers the teacher their own assigned assessments. The
 * teacher of the operator chain holds only an access_grants row (no user_roles row), so
 * GET /academic/assessment-assignments is admitted by the grant through the REAL guard chain;
 * only the identity provider session (SupabaseGuard) is stubbed.
 */
const PATH = '/academic/assessment-assignments';
const CLASS = '3a000000-0000-4000-8000-00000000003a';
const YEAR = '3b000000-0000-4000-8000-00000000003b';

async function appFor(actor: string) {
  const db = grantStoreFake();
  for (const principal of [STAFF, STAFF_2]) {
    seedGrant(db, {
      principal_id: principal,
      role: 'teacher',
      granted_by: ADMIN,
    });
  }
  // Prisma applies the nested class_sections predicate; the fake holds one row per teacher.
  const class_subjects = {
    findMany: jest.fn((a: { where: { teacher_id: string } }) =>
      Promise.resolve(
        a.where.teacher_id === STAFF
          ? [
              {
                id: '3c000000-0000-4000-8000-00000000003c',
                subject_id: '3d000000-0000-4000-8000-00000000003d',
                subjects: { name: 'Mathematics' },
                class_sections: {
                  class_id: CLASS,
                  classes: { name: 'Grade 4', academic_year_id: YEAR },
                },
              },
            ]
          : [],
      ),
    ),
  };
  const terms = table(
    [
      {
        id: '3e000000-0000-4000-8000-00000000003e',
        name: 'Term 1',
        tenant_id: TENANT_A,
        academic_year_id: YEAR,
      },
    ],
    [],
  );
  // The label guard of the route reads further tables; a label-less teacher has
  // no row in any of them, so each unlisted delegate answers empty.
  const people = [STAFF, STAFF_2, ADMIN].map((id) => ({
    id,
    tenant_id: TENANT_A,
    status: 'active',
    deleted_at: null,
  }));
  const stored = {
    public_users: table(people, []),
    tenants: table([{ id: TENANT_A, status: 'active', is_active: true }], []),
    access_grants: db.access_grants,
    access_grant_revocations: db.access_grant_revocations,
    organizations: db.organizations,
    profiles: table(people, []),
    $queryRaw: jest.fn(() => Promise.resolve([])),
    class_subjects,
    terms,
  };
  const prisma = new Proxy(stored, {
    get: (target, key) =>
      typeof key !== 'string' || key === 'then' || key in target
        ? Reflect.get(target, key)
        : table([], []),
  });
  const module = await Test.createTestingModule({
    controllers: [AcademicAssessmentAssignmentsController],
    providers: [
      AssessmentAssignmentsService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        Object.assign(context.switchToHttp().getRequest<object>(), {
          user: { sub: actor, tenant_id: TENANT_A },
        });
        return true;
      },
    })
    .compile();
  const app: INestApplication = module.createNestApplication({
    logger: false,
  });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.init();
  return { app, class_subjects };
}

describe('BP-GRADE-DRAFT-001 assigned assessments for a grant-only teacher', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('BP-GRADE-DRAFT-001: admits a grant-only teacher to their own assignments', async () => {
    const built = await appFor(STAFF);
    app = built.app;
    const response = await request(app.getHttpServer()).get(
      `${PATH}?organization_id=${SCHOOL_A}`,
    );
    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([
      expect.objectContaining({
        subject_name: 'Mathematics',
        cohort_id: CLASS,
        periods: [
          { id: '3e000000-0000-4000-8000-00000000003e', name: 'Term 1' },
        ],
      }),
    ]);
    expect(built.class_subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT_A,
          teacher_id: STAFF,
        }),
      }),
    );
  });

  it("BP-GRADE-DRAFT-001: another teacher sees none of the first teacher's assignments", async () => {
    app = (await appFor(STAFF_2)).app;
    const response = await request(app.getHttpServer()).get(
      `${PATH}?organization_id=${SCHOOL_A}`,
    );
    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([]);
  });

  it('BP-GRADE-DRAFT-001: refuses a sibling school and a principal with no grant', async () => {
    const granted = await appFor(STAFF);
    app = granted.app;
    const sibling = await request(app.getHttpServer()).get(
      `${PATH}?organization_id=${SCHOOL_A2}`,
    );
    // A school outside the grant answers the identical not-found body (INV-AUTHZ-025).
    expect(sibling.status).toBe(404);
    expect(granted.class_subjects.findMany).not.toHaveBeenCalled();
    await app.close();
    const stranger = await appFor(ADMIN);
    app = stranger.app;
    const refused = await request(app.getHttpServer()).get(
      `${PATH}?organization_id=${SCHOOL_A}`,
    );
    expect(refused.status).toBe(403);
    expect(stranger.class_subjects.findMany).not.toHaveBeenCalled();
  });
});
