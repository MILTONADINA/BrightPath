import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { TvetAssessmentsController } from './tvet-assessments.controller';
import { TvetLogbookController } from './tvet-logbook.controller';
import { TvetIndustryFacade } from './tvet-industry.facade';
import { TvetService } from './tvet.service';

const TENANT_ID = '10000000-0000-4000-8000-000000000001';
const STAFF_ID = '20000000-0000-4000-8000-000000000001';
const STUDENT_ID = '30000000-0000-4000-8000-000000000001';
const UNIT_ID = '40000000-0000-4000-8000-000000000001';
const ENROLLMENT_ID = '50000000-0000-4000-8000-000000000001';
const ASSESSMENT_ID = '60000000-0000-4000-8000-000000000001';
const OTHER_TENANT_ID = '70000000-0000-4000-8000-000000000001';
const OTHER_STUDENT_ID = '80000000-0000-4000-8000-000000000001';

@Controller('tvet-instructor-preservation')
@UseGuards(SupabaseGuard, RolesGuard)
class PermissionBoundaryController {
  @Get('admin')
  @Roles(UserRole.ADMIN)
  admin() {
    return { tag: 'admin-route-must-not-reach-instructor' };
  }

  @Get('finance')
  @Roles(UserRole.BURSAR)
  finance() {
    return { tag: 'finance-route-must-not-reach-instructor' };
  }
}

describe('TVET instructor-only HTTP workflow', () => {
  let app: INestApplication;

  const prisma = {
    user_roles: {
      findMany: jest.fn(({ where }: { where: { user_id: string } }) => {
        const role = where.user_id.replace('-only-user', '');
        return Promise.resolve([{ role, tenant_id: TENANT_ID }]);
      }),
      findFirst: jest.fn().mockResolvedValue({ tenant_id: TENANT_ID }),
    },
    staff: {
      findFirst: jest.fn().mockResolvedValue({ id: STAFF_ID }),
    },
  };

  const industry = {
    getInstructorAssignedUnits: jest.fn((_tenantId: string, userId: string) => [
      {
        id: UNIT_ID,
        unit_code: 'TVET-TAG-101',
        tag: `units-for-${userId}`,
      },
    ]),
    getPendingAssessmentsCount: jest.fn().mockResolvedValue(17),
    getInstructorTraineeCount: jest.fn().mockResolvedValue(23),
    getPendingLogbooksCount: jest.fn().mockResolvedValue(31),
  };

  const tvet = {
    createCompetencyAssessment: jest.fn((data: Record<string, unknown>) => ({
      id: ASSESSMENT_ID,
      tag: 'created-assessment-for-assigned-trainee',
      ...data,
    })),
    updateCompetencyAssessment: jest.fn(
      (id: string, data: Record<string, unknown>) => ({
        id,
        tag: 'updated-assessment-for-assigned-trainee',
        ...data,
      }),
    ),
    getStudentCompetencyProgress: jest.fn().mockResolvedValue({
      tag: 'foreign-trainee-progress-must-not-reach-instructor',
    }),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [
        TvetAssessmentsController,
        TvetLogbookController,
        PermissionBoundaryController,
      ],
      providers: [
        RolesGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: TvetIndustryFacade, useValue: industry },
        { provide: TvetService, useValue: tvet },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: {
          switchToHttp(): { getRequest(): Record<string, any> };
        }) => {
          const req = context.switchToHttp().getRequest();
          const role = String(req.headers['x-test-role'] ?? 'student');
          req.user = {
            sub: `${role}-only-user`,
            tenant_id: TENANT_ID,
          };
          return true;
        },
      })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves all four dashboard calls and assessment writes to an instructor-only user', async () => {
    const get = (path: string) =>
      request(app.getHttpServer()).get(path).set('x-test-role', 'instructor');

    const units = await get('/tvet/instructor/units').expect(200);
    expect(units.body).toEqual([
      expect.objectContaining({
        id: UNIT_ID,
        tag: 'units-for-instructor-only-user',
      }),
    ]);

    const pending = await get('/tvet/instructor/pending-assessments').expect(
      200,
    );
    expect(Number(pending.text)).toBe(17);

    const trainees = await get('/tvet/instructor/trainee-count').expect(200);
    expect(Number(trainees.text)).toBe(23);

    const logbooks = await get('/tvet/logbooks/pending-count').expect(200);
    expect(Number(logbooks.text)).toBe(31);
    expect(industry.getPendingLogbooksCount).toHaveBeenLastCalledWith(
      TENANT_ID,
      'instructor-only-user',
    );

    const created = await request(app.getHttpServer())
      .post('/tvet/assessments')
      .set('x-test-role', 'instructor')
      .send({
        student_id: STUDENT_ID,
        unit_id: UNIT_ID,
        enrollment_id: ENROLLMENT_ID,
        theory_result: 'competent',
        practical_result: 'competent',
      })
      .expect(201);
    expect(created.body).toEqual(
      expect.objectContaining({
        id: ASSESSMENT_ID,
        student_id: STUDENT_ID,
        unit_id: UNIT_ID,
        assessor_id: STAFF_ID,
        tenant_id: TENANT_ID,
        tag: 'created-assessment-for-assigned-trainee',
      }),
    );
    expect(tvet.createCompetencyAssessment).toHaveBeenLastCalledWith(
      expect.objectContaining({
        student_id: STUDENT_ID,
        unit_id: UNIT_ID,
        assessor_id: STAFF_ID,
        tenant_id: TENANT_ID,
      }),
      {
        userId: STAFF_ID,
        actorUserId: 'instructor-only-user',
        roles: ['instructor'],
      },
    );

    const updated = await request(app.getHttpServer())
      .patch(`/tvet/assessments/${ASSESSMENT_ID}`)
      .set('x-test-role', 'instructor')
      .send({ feedback: 'tagged-instructor-review' })
      .expect(200);
    expect(updated.body).toEqual({
      id: ASSESSMENT_ID,
      feedback: 'tagged-instructor-review',
      tag: 'updated-assessment-for-assigned-trainee',
    });
    expect(tvet.updateCompetencyAssessment).toHaveBeenLastCalledWith(
      ASSESSMENT_ID,
      { feedback: 'tagged-instructor-review' },
      TENANT_ID,
      {
        userId: STAFF_ID,
        actorUserId: 'instructor-only-user',
        roles: ['instructor'],
      },
    );
  });

  it.each(['chief_instructor', 'tvet_deputy', 'hod_tvet', 'tvet_principal'])(
    'serves the four mounted dashboard reads to canonical %s',
    async (role) => {
      const get = (path: string) =>
        request(app.getHttpServer()).get(path).set('x-test-role', role);

      const units = await get('/tvet/instructor/units').expect(200);
      expect(units.body[0]).toEqual(
        expect.objectContaining({ tag: `units-for-${role}-only-user` }),
      );
      await get('/tvet/instructor/pending-assessments').expect(200);
      await get('/tvet/instructor/trainee-count').expect(200);
      await get('/tvet/logbooks/pending-count').expect(200);
      expect(industry.getPendingLogbooksCount).toHaveBeenLastCalledWith(
        TENANT_ID,
        undefined,
      );
    },
  );

  it.each([
    ['GET', '/tvet/instructor/units'],
    ['GET', '/tvet/instructor/pending-assessments'],
    ['GET', '/tvet/instructor/trainee-count'],
    ['GET', '/tvet/logbooks/pending-count'],
    ['POST', '/tvet/assessments'],
    ['PATCH', `/tvet/assessments/${ASSESSMENT_ID}`],
  ])(
    '%s %s stays 403 without an instructor or teacher role',
    async (method, path) => {
      const response = await request(app.getHttpServer())
        [method.toLowerCase() as 'get'](path)
        .set('x-test-role', 'student')
        .send({ feedback: 'tagged-unauthorized-attempt' });

      expect(response.status).toBe(403);
      expect(response.body).toEqual(
        expect.objectContaining({
          statusCode: 403,
          error: 'Forbidden',
        }),
      );
      expect(response.body.message).toContain('Insufficient permissions');
    },
  );

  it.each([
    ['/tvet-instructor-preservation/admin', 'admin'],
    ['/tvet-instructor-preservation/finance', 'bursar'],
    [`/tvet/assessments/${ASSESSMENT_ID}`, 'admin'],
  ])('keeps instructor-only users out of %s', async (path, requiredRole) => {
    const response = path.includes('/assessments/')
      ? await request(app.getHttpServer())
          .delete(path)
          .set('x-test-role', 'instructor')
      : await request(app.getHttpServer())
          .get(path)
          .set('x-test-role', 'instructor');

    expect(response.status).toBe(403);
    expect(response.body).toEqual(
      expect.objectContaining({ statusCode: 403, error: 'Forbidden' }),
    );
    expect(response.body.message).toContain(`Required: ${requiredRole}`);
  });

  it('rejects a client tenant override before any instructor handler runs', async () => {
    industry.getInstructorAssignedUnits.mockClear();

    const response = await request(app.getHttpServer())
      .get('/tvet/instructor/units')
      .set('x-test-role', 'instructor')
      .set('x-tenant-id', OTHER_TENANT_ID);

    expect(response.status).toBe(403);
    expect(response.body).toEqual(
      expect.objectContaining({
        statusCode: 403,
        error: 'Forbidden',
        message: 'Tenant context mismatch',
      }),
    );
    expect(industry.getInstructorAssignedUnits).not.toHaveBeenCalled();
  });

  it('does not open the generic trainee-progress read to instructors', async () => {
    tvet.getStudentCompetencyProgress.mockClear();

    const response = await request(app.getHttpServer())
      .get(`/tvet/students/${OTHER_STUDENT_ID}/progress`)
      .set('x-test-role', 'instructor');

    expect(response.status).toBe(403);
    expect(response.body).toEqual(
      expect.objectContaining({ statusCode: 403, error: 'Forbidden' }),
    );
    expect(response.body.message).toContain(
      'Required: admin or principal or teacher or student',
    );
    expect(tvet.getStudentCompetencyProgress).not.toHaveBeenCalled();
  });

  it('preserves the existing teacher-based TVET access', async () => {
    const get = (path: string) =>
      request(app.getHttpServer()).get(path).set('x-test-role', 'teacher');

    const units = await get('/tvet/instructor/units').expect(200);
    expect(units.body[0]).toEqual(
      expect.objectContaining({ tag: 'units-for-teacher-only-user' }),
    );
    await get('/tvet/instructor/pending-assessments').expect(200);
    await get('/tvet/instructor/trainee-count').expect(200);
    await get('/tvet/logbooks/pending-count').expect(200);
    expect(industry.getPendingLogbooksCount).toHaveBeenLastCalledWith(
      TENANT_ID,
      undefined,
    );

    const created = await request(app.getHttpServer())
      .post('/tvet/assessments')
      .set('x-test-role', 'teacher')
      .send({ student_id: STUDENT_ID, unit_id: UNIT_ID })
      .expect(201);
    expect(created.body).toEqual(
      expect.objectContaining({
        tag: 'created-assessment-for-assigned-trainee',
        tenant_id: TENANT_ID,
      }),
    );

    const updated = await request(app.getHttpServer())
      .patch(`/tvet/assessments/${ASSESSMENT_ID}`)
      .set('x-test-role', 'teacher')
      .send({ feedback: 'tagged-existing-teacher-update' })
      .expect(200);
    expect(updated.body).toEqual(
      expect.objectContaining({
        tag: 'updated-assessment-for-assigned-trainee',
        feedback: 'tagged-existing-teacher-update',
      }),
    );
  });
});
