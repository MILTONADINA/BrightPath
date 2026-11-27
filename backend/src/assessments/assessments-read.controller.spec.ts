import { controllerDriver } from './lms-quiz-acceptance.spec-helper';
import { ac0645, ac0646 } from './lms-quiz-acceptance-scenarios.spec-helper';
import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { AssessmentsReadController } from './assessments-read.controller';
import { AssessmentsService } from './assessments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ForbiddenException } from '@nestjs/common';

describe('AssessmentsReadController', () => {
  let controller: AssessmentsReadController;

  const mockAssessmentsService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    getStatistics: jest.fn(),
    findGrades: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssessmentsReadController],
      providers: [
        // AssessmentListReadGuard (INV-AUTHZ-046) injects PrismaService; the guard is not exercised here.
        { provide: PrismaService, useValue: {} },
        { provide: AssessmentsService, useValue: mockAssessmentsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssessmentsReadController>(
      AssessmentsReadController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const req: any = {
    user: { sub: 'u1', tenant_id: 't1' },
    userRoles: ['teacher'],
  };

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have GET methods', () => {
    expect(controller.findAll).toBeDefined();
    expect(controller.findOne).toBeDefined();
    expect(controller.getStatistics).toBeDefined();
    expect(controller.findGrades).toBeDefined();
  });

  it.each(['findAll', 'findOne', 'getStatistics', 'findGrades'] as const)(
    'admits the canonical class_teacher role on %s',
    (method) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        AssessmentsReadController.prototype[method],
      );
      expect(roles).toContain(UserRole.CLASS_TEACHER);
    },
  );

  it.each(['findAll', 'findOne', 'getStatistics', 'findGrades'] as const)(
    'preserves the deputy-principal assessment review path on %s',
    (method) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        AssessmentsReadController.prototype[method],
      );
      expect(roles).toContain(UserRole.DEPUTY_PRINCIPAL);
    },
  );

  describe('findAll', () => {
    it('should delegate with filters including type', async () => {
      mockAssessmentsService.findAll.mockResolvedValue([]);
      await controller.findAll(
        'c1',
        't1',
        's1',
        'draft',
        'quiz',
        50,
        'cursor-1',
        req,
      );
      expect(mockAssessmentsService.findAll).toHaveBeenCalledWith(
        't1',
        {
          classId: 'c1',
          termId: 't1',
          subjectId: 's1',
          status: 'draft',
          type: 'quiz',
          limit: 50,
          after: 'cursor-1',
        },
        { userId: 'u1', roles: ['teacher'] },
      );
    });

    it('rejects with 403 and never calls the service when the tenant is missing', async () => {
      await expect(async () =>
        Reflect.apply(controller.findAll, controller, [
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          100,
          undefined,
          { user: { sub: '', tenant_id: '' } },
        ]),
      ).rejects.toThrow(ForbiddenException);
      expect(mockAssessmentsService.findAll).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return single assessment', async () => {
      mockAssessmentsService.findOne.mockResolvedValue({ id: 'a1' });
      const result = await controller.findOne('a1', req);
      expect(mockAssessmentsService.findOne).toHaveBeenCalledWith('a1', 't1', {
        userId: 'u1',
        roles: ['teacher'],
      });
      expect(result).toEqual({ id: 'a1' });
    });

    it('rejects with 403 and never calls the service when the tenant is missing', async () => {
      await expect(async () =>
        controller.findOne(
          'a1',
          authenticatedRequestFixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockAssessmentsService.findOne).not.toHaveBeenCalled();
    });
  });

  describe('getStatistics', () => {
    it('should return assessment stats', async () => {
      mockAssessmentsService.getStatistics.mockResolvedValue({
        count: 10,
        average: 75,
      });
      const result = await controller.getStatistics('a1', req);
      expect(mockAssessmentsService.getStatistics).toHaveBeenCalledWith(
        'a1',
        't1',
        { userId: 'u1', roles: ['teacher'] },
      );
      expect(result.average).toBe(75);
    });

    it('rejects with 403 and never calls the service when the tenant is missing', async () => {
      await expect(async () =>
        controller.getStatistics(
          'a1',
          authenticatedRequestFixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockAssessmentsService.getStatistics).not.toHaveBeenCalled();
    });
  });

  describe('findGrades', () => {
    it('should return grades for assessment', async () => {
      mockAssessmentsService.findGrades.mockResolvedValue([{ id: 'g1' }]);
      const result = await controller.findGrades('a1', 50, 'cursor-2', req);
      expect(mockAssessmentsService.findGrades).toHaveBeenCalledWith(
        'a1',
        't1',
        { userId: 'u1', roles: ['teacher'] },
        50,
        'cursor-2',
      );
      expect(result).toEqual([{ id: 'g1' }]);
    });

    it('rejects with 403 and never calls the service when the tenant is missing', async () => {
      await expect(async () =>
        Reflect.apply(controller.findGrades, controller, [
          'a1',
          100,
          undefined,
          {
            user: { sub: '', tenant_id: '' },
          },
        ]),
      ).rejects.toThrow(ForbiddenException);
      expect(mockAssessmentsService.findGrades).not.toHaveBeenCalled();
    });
  });
});

/**
 * BPB-LMS-QUIZ-MODEL D4 joined journey (features/feature-71-lms-quiz-model.md, Test
 * Coverage Map): each case drives the LmsQuizModel, LmsQuizKeys and LmsQuizAttempts controllers behind the real global pipes
 * and asserts every sentence of its Gherkin scenario.
 */
describe('BPB-LMS-QUIZ-MODEL D4 joined journey', () => {
  it('BP-BLUEPRINT-0645-AC-001: Inspect every learner API, source map, cache and offline package with answer-key canaries', () =>
    ac0645(controllerDriver));
  it('BP-BLUEPRINT-0646-AC-001: Submit a quiz while explanations are unpublished', () =>
    ac0646(controllerDriver));
});
