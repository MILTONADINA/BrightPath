import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from './supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { asPrisma } from '../common/testing/in-memory-where';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { AcademicAssessmentReadController } from '../academic/academic-assessment-read.controller';
import { AcademicAssessmentPolicyController } from '../academic/academic-assessment-policy.controller';
import { AssessmentDefinitionBindingService } from '../academic/assessment-definition-binding.service';
import { AssessmentPolicyVersionsService } from '../academic/assessment-policy-versions.service';
import { StudentsController } from '../students/students.controller';
import { StudentsService } from '../students/students.service';
import { StudentsCoreService } from '../students/students-core.service';
import { ClassesController } from '../classes/classes.controller';
import { ClassesService } from '../classes/classes.service';
import { listClassesForActor } from '../classes/classes-list-query.helper';
import { AssessmentsListController } from '../grades/assessments/assessments-list.controller';
import { GradesService } from '../grades/grades.service';
import { GradesAssessmentsListService } from '../grades/grades-assessments-list.service';
import { PrincipalCapabilitiesController } from './principal-capabilities.controller';
import { PrincipalCapabilitiesService } from './principal-capabilities.service';
import { PrincipalGrantTransitionsService } from './principal-grant-transitions.service';
import { PrincipalAccessAdminService } from './principal-access-admin.service';
import { UnconfiguredGrantNotifier } from './principal-grant-delivery.helper';
import {
  authenticate,
  opacityWorld,
  refusal,
  table,
  ACTOR,
  TENANT,
  SCHOOL,
  SIBLING_SCHOOL,
  FOREIGN_SCHOOL,
  MISSING,
  SCHOOL_PROFILE,
  SIBLING_PROFILE,
  FOREIGN_PROFILE,
} from './school-existence-opacity.spec-helper';

// Real authorization guards and read implementations; synthetic authentication
// and persistence only. Development/test admission is not release approval.
describe('SEC-069 named-school opacity through the six reported HTTP routes', () => {
  let app: INestApplication;
  const db = {
    ...opacityWorld(),
    $transaction: async <T>(
      fn: (tx: PrismaService) => Promise<T>,
    ): Promise<T> => fn(asPrisma(db)),
    assessment_definitions: table([]),
    assessment_responsible_actors: table([]),
    session_reauth_proofs: {
      findFirst: jest.fn(async () => ({
        authenticated_at: new Date(),
        method: 'mfa',
      })),
    },
    access_grants: {
      findMany: jest.fn(
        async ({
          where,
        }: {
          where: { scope_kind?: string; role?: string | { in: string[] } };
        }) =>
          where.scope_kind === 'PLATFORM' ||
          (where.role &&
            !(typeof where.role === 'string'
              ? where.role === 'school_administrator'
              : where.role.in.includes('school_administrator')))
            ? []
            : [
                {
                  id: 'grant-a',
                  tenant_id: TENANT,
                  principal_id: ACTOR,
                  organization_id: SCHOOL,
                  role: 'school_administrator',
                  scope_kind: 'SCHOOL',
                  status: 'ACTIVE',
                  operations: ['access.grant.issue', 'access.grant.read'],
                  effective_from: new Date('2026-01-01'),
                  effective_to: null,
                  purposes: [],
                  forbidden_purposes: [],
                  mfa_condition: 'NONE',
                },
              ],
      ),
    },
  };
  beforeAll(async () => {
    const prisma = asPrisma(db);
    const module = await Test.createTestingModule({
      controllers: [
        AcademicAssessmentReadController,
        AcademicAssessmentPolicyController,
        StudentsController,
        ClassesController,
        AssessmentsListController,
        PrincipalCapabilitiesController,
      ],
      providers: [
        { provide: PrismaService, useValue: db },
        {
          provide: AssessmentDefinitionBindingService,
          useValue: new AssessmentDefinitionBindingService(prisma),
        },
        {
          provide: AssessmentPolicyVersionsService,
          useValue: new AssessmentPolicyVersionsService(prisma),
        },
        { provide: StudentsService, useValue: new StudentsCoreService(prisma) },
        {
          provide: ClassesService,
          useValue: {
            findAll: (userId: string) => listClassesForActor(prisma, userId),
          },
        },
        { provide: GradesService, useValue: {} },
        {
          provide: GradesAssessmentsListService,
          useValue: new GradesAssessmentsListService(prisma),
        },
        {
          provide: PrincipalCapabilitiesService,
          useValue: new PrincipalCapabilitiesService(
            prisma,
            new UnconfiguredGrantNotifier(),
          ),
        },
        { provide: PrincipalGrantTransitionsService, useValue: {} },
        { provide: PrincipalAccessAdminService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          authenticate.canActivate(context);
          context
            .switchToHttp()
            .getRequest<{ user: { sessionId?: string } }>().user.sessionId =
            'synthetic-session';
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => app.close());

  it.each([
    '/academic/assessments',
    '/academic/assessment-policies',
    '/students',
    '/classes',
    '/grades/assessments/list',
    '/access/grants/delegable',
  ])(
    'SEC-069 %s refuses sibling, absent and foreign schools identically',
    async (route) => {
      const read = (organization_id: string) =>
        request(app.getHttpServer())
          .get(route)
          .set('x-request-id', ACTOR)
          .query({ organization_id, scope_kind: 'SCHOOL', period_id: SCHOOL });
      const sibling = await read(SIBLING_SCHOOL);
      const absent = await read(MISSING);
      const foreign = await read(FOREIGN_SCHOOL);
      expect(sibling.status).toBe(404);
      expect(refusal(sibling)).toEqual(refusal(absent));
      expect(refusal(sibling)).toEqual(refusal(foreign));
      const own = await read(SCHOOL);
      expect(own.status).toBe(200);
    },
  );

  it('SEC-069 school-profile ids preserve covered aliases and hide uncovered aliases', async () => {
    const read = (schoolId: string) =>
      request(app.getHttpServer())
        .get('/classes')
        .set('x-request-id', ACTOR)
        .query({ schoolId });
    const sibling = await read(SIBLING_PROFILE);
    const absent = await read(MISSING);
    const foreign = await read(FOREIGN_PROFILE);
    expect(sibling.status).toBe(404);
    expect(refusal(sibling)).toEqual(refusal(absent));
    expect(refusal(sibling)).toEqual(refusal(foreign));
    expect((await read(SCHOOL_PROFILE)).status).toBe(200);
  });

  it.each(['schoolId', 'school_id', 'organizationId', 'orgId'])(
    'SEC-069 the %s query alias does not bypass opacity',
    async (key) => {
      const read = (id: string) =>
        request(app.getHttpServer())
          .get('/classes')
          .set('x-request-id', ACTOR)
          .query({ [key]: id });
      const sibling = await read(SIBLING_SCHOOL);
      const absent = await read(MISSING);
      const foreign = await read(FOREIGN_SCHOOL);
      expect(sibling.status).toBe(404);
      expect(refusal(sibling)).toEqual(refusal(absent));
      expect(refusal(sibling)).toEqual(refusal(foreign));
      expect((await read(SCHOOL)).status).toBe(200);
    },
  );
});
