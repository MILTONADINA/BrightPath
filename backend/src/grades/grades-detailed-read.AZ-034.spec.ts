/**
 * C11 AZ-034 attack spec: GET /grades/student/:studentId/detailed.
 *
 * Hypothesis: a non-owner staff role reads a learner's detailed grades by id,
 * and a malformed id surfaces as a 500. Real GradesController + real
 * GradesReadsService (assertStudentGradeAccessScoped) + the real global
 * HttpExceptionFilter and validation pipe, over a predicate-applying fake
 * Prisma. The fake answers a non-UUID id on a @db.Uuid column the way Prisma
 * does against Postgres (P2023, "Inconsistent column data").
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { refusal } from '../auth/school-existence-opacity.spec-helper';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { GradesController } from './grades.controller';
import { GradesOwnershipService } from './grades-ownership.service';
import { GradesReadsService } from './grades-reads.service';
import { GradesService } from './grades.service';
import type { StudentGradesPageQuery } from './grades-student-pagination.helper';
import type { GradeReadCaller } from './grades-read-authorization.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const T = 'tenant-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const LEARNER_A = '11111111-1111-4111-8111-111111111111';
const LEARNER_B = '22222222-2222-4222-8222-222222222222';
const FOREIGN_TENANT_LEARNER = '33333333-3333-4333-8333-333333333333';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Principal = {
  roles: string[];
  rows: { role: string; organization_id: string | null }[];
};
const PRINCIPALS: Record<string, Principal> = {
  'owner-teacher@example.test': {
    roles: ['teacher'],
    rows: [{ role: 'teacher', organization_id: SCHOOL_A }],
  },
  'other-teacher@example.test': {
    roles: ['teacher'],
    rows: [{ role: 'teacher', organization_id: SCHOOL_A }],
  },
  'admin-a@example.test': {
    roles: ['admin'],
    rows: [{ role: 'admin', organization_id: SCHOOL_A }],
  },
  'admin-b@example.test': {
    roles: ['admin'],
    rows: [{ role: 'admin', organization_id: SCHOOL_B }],
  },
};

const students = [
  { id: LEARNER_A, tenant_id: T, organization_id: SCHOOL_A, profile_id: null },
  { id: LEARNER_B, tenant_id: T, organization_id: SCHOOL_B, profile_id: null },
  {
    id: FOREIGN_TENANT_LEARNER,
    tenant_id: 'tenant-2',
    organization_id: 'school-x',
    profile_id: null,
  },
];
const enrollments = [{ student_id: LEARNER_A, class_section_id: 'sec-a1' }];
const classSubjects = [
  { class_section_id: 'sec-a1', teacher_id: 'owner-teacher@example.test' },
];
const grades = [
  {
    id: 'g-a',
    student_id: LEARNER_A,
    tenant_id: T,
    organization_id: SCHOOL_A,
    marks_obtained: 64,
  },
];

const malformedUuid = () =>
  new Prisma.PrismaClientKnownRequestError(
    'Inconsistent column data: Error creating UUID',
    { code: 'P2023', clientVersion: 'test' },
  );

type GradeWhere = {
  student_id: string;
  tenant_id: string;
  organization_id?: string;
};
const gradeHits = (where: GradeWhere) =>
  grades.filter(
    (g) =>
      g.student_id === where.student_id &&
      g.tenant_id === where.tenant_id &&
      (where.organization_id === undefined ||
        g.organization_id === where.organization_id),
  );

const db = {
  students: {
    findFirst: jest.fn(
      async ({ where }: { where: { id: string; tenant_id: string } }) => {
        if (!UUID.test(where.id)) throw malformedUuid();
        return (
          students.find(
            (s) => s.id === where.id && s.tenant_id === where.tenant_id,
          ) ?? null
        );
      },
    ),
  },
  user_roles: {
    findMany: jest.fn(
      async ({ where }: { where: { user_id: string } }) =>
        PRINCIPALS[where.user_id]?.rows ?? [],
    ),
  },
  staff: { findFirst: jest.fn(async () => null) },
  guardians: { findFirst: jest.fn(async () => null) },
  student_enrollments: {
    findFirst: jest.fn(
      async ({
        where,
      }: {
        where: {
          student_id: string;
          OR: {
            class_sections?: {
              class_subjects?: { some: { teacher_id: string } };
            };
          }[];
        };
      }) => {
        const teacherIds = where.OR.flatMap((clause) => {
          const teacher =
            clause.class_sections?.class_subjects?.some.teacher_id;
          return teacher ? [teacher] : [];
        });
        const hit = enrollments.find(
          (e) =>
            e.student_id === where.student_id &&
            classSubjects.some(
              (cs) =>
                cs.class_section_id === e.class_section_id &&
                teacherIds.includes(cs.teacher_id),
            ),
        );
        return hit ? { id: 'enr-1' } : null;
      },
    ),
  },
  grades: {
    findMany: jest.fn(async ({ where }: { where: GradeWhere }) =>
      gradeHits(where),
    ),
    count: jest.fn(
      async ({ where }: { where: GradeWhere }) => gradeHits(where).length,
    ),
  },
};
staffedAt(db, SCHOOL_A, SCHOOL_B, 'school-x');

describe('C11 AZ-034: GET /grades/student/:studentId/detailed', () => {
  let app: INestApplication;
  const read = (studentId: string, user: string) =>
    request(app.getHttpServer())
      .get(`/api/v1/grades/student/${studentId}/detailed`)
      .query({ page: '1' })
      .set('x-request-id', LEARNER_A)
      .set('x-test-user', user);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [GradesController],
      providers: [
        GradesReadsService,
        { provide: PrismaService, useValue: db },
        {
          provide: GradesService,
          inject: [GradesReadsService],
          useFactory: (reads: GradesReadsService) => ({
            findByStudent: (
              studentId: string,
              tenantId: string,
              termId?: string,
              learnerOnly?: boolean,
              pagination?: StudentGradesPageQuery,
              caller?: GradeReadCaller,
            ) =>
              reads.findByStudent(
                studentId,
                tenantId,
                termId,
                learnerOnly,
                pagination,
                caller,
              ),
          }),
        },
        { provide: GradesOwnershipService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          const sub = String(req.headers['x-test-user']);
          req.user = { sub, tenant_id: T };
          req.userRoles = PRINCIPALS[sub]?.roles ?? [];
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => app.close());
  beforeEach(() => {
    db.grades.findMany.mockClear();
    db.grades.count.mockClear();
  });

  it('AZ-034: the owning (assigned) teacher reads the learner detailed grades', async () => {
    const res = await read(LEARNER_A, 'owner-teacher@example.test').expect(200);
    expect(res.body.data.data ?? res.body.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: 'g-a' })]),
    );
  });

  it('AZ-034: the school admin of the learner school reads them', async () => {
    const res = await read(LEARNER_A, 'admin-a@example.test').expect(200);
    expect(res.body.data).toEqual(grades);
  });

  it('AZ-034: a same-school teacher with no teaching relationship is refused 403 and no grade is read', async () => {
    await read(LEARNER_A, 'other-teacher@example.test').expect(403);
    expect(db.grades.findMany).not.toHaveBeenCalled();
  });

  it('AZ-034: sibling, absent and foreign learners share an opaque 404 and no grade is read', async () => {
    const siblingA = await read(LEARNER_A, 'admin-b@example.test').expect(404);
    const siblingB = await read(LEARNER_B, 'admin-a@example.test').expect(404);
    const absent = await read(
      '44444444-4444-4444-8444-444444444444',
      'admin-a@example.test',
    ).expect(404);
    const foreign = await read(
      FOREIGN_TENANT_LEARNER,
      'admin-a@example.test',
    ).expect(404);
    expect(refusal(siblingA)).toEqual(refusal(absent));
    expect(refusal(siblingB)).toEqual(refusal(absent));
    expect(refusal(foreign)).toEqual(refusal(absent));
    expect(db.grades.findMany).not.toHaveBeenCalled();
    expect(db.grades.count).not.toHaveBeenCalled();
  });

  it('AZ-034: another tenant learner id is 404 and no grade is read', async () => {
    await read(FOREIGN_TENANT_LEARNER, 'admin-a@example.test').expect(404);
    expect(db.grades.findMany).not.toHaveBeenCalled();
  });

  it.each(['not-a-uuid', '1', "x' OR 1=1 --"])(
    'AZ-034: a malformed studentId %p is 400, never 500, and no grade is read',
    async (bad) => {
      const res = await read(encodeURIComponent(bad), 'admin-a@example.test');
      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body)).not.toContain('Inconsistent column');
      expect(db.grades.findMany).not.toHaveBeenCalled();
    },
  );
});
