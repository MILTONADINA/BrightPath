import { Test } from '@nestjs/testing';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ExamTimetableSlotsController } from './exam-timetable-slots.controller';
import { ExamTimetableSlotsService } from './exam-timetable-slots.service';
import { PracticeTestResultsService } from './practice-test-results.service';
import { PracticeTestsService } from './practice-tests.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

type PracticeRequest = {
  user: { sub: string };
  organizationScope: { tenantWide: boolean; organizationIds: string[] };
};

describe('J089 practice catalogue unavailable HTTP contract', () => {
  let app: INestApplication;
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    },
    students: { findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }) },
    kcpe_prep_modules: { findMany: jest.fn() },
    practice_test_results: { create: jest.fn() },
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ExamTimetableSlotsController],
      providers: [
        PracticeTestsService,
        PracticeTestResultsService,
        { provide: ExamTimetableSlotsService, useValue: {} },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<PracticeRequest>();
          req.user = { sub: 'caller-1' };
          req.organizationScope = {
            tenantWide: false,
            organizationIds: ['school-1'],
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });

  it('returns the stable unavailable code and displayable message rather than a success list', async () => {
    const response = await request(app.getHttpServer())
      .get('/exams/practice-tests?examType=KCPE&subject=mathematics')
      .expect(503);
    expect(response.body).toEqual({
      code: 'EXAMS.PRACTICE_CATALOGUE.NOT_AVAILABLE',
      message:
        'Practice tests are not available until curriculum scope, supplier and content rights are approved.',
    });
    expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'caller-1' },
      select: { tenant_id: true },
    });
    expect(prisma.kcpe_prep_modules.findMany).not.toHaveBeenCalled();
  });

  it('refuses a stale client result submission with the same code and no write', async () => {
    const response = await request(app.getHttpServer())
      .post('/exams/practice-tests/results')
      .send({
        examType: 'KCPE',
        studentId: 'student-1',
        moduleId: 'module-1',
        score: 50,
        timeSpentMinutes: 1,
      })
      .expect(503);
    expect(response.body.code).toBe('EXAMS.PRACTICE_CATALOGUE.NOT_AVAILABLE');
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'student-1',
        tenant_id: 'tenant-1',
        deleted_at: null,
        organization_id: { in: ['school-1'] },
      },
      select: { id: true },
    });
    expect(prisma.practice_test_results.create).not.toHaveBeenCalled();
  });
});
