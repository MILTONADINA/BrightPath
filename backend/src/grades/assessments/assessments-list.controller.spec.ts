import { Test, TestingModule } from '@nestjs/testing';
import { AssessmentsListController } from './assessments-list.controller';
import { GradesService } from '../grades.service';
import { GradesAssessmentsListService } from '../grades-assessments-list.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

describe('AssessmentsListController', () => {
  let controller: AssessmentsListController;

  const listService = {
    listForPortal: jest.fn(),
    workflowList: jest.fn(),
    workflowStats: jest.fn(),
  };
  const gradesService = {
    getAssessmentGrades: jest.fn(),
    getAssessmentScores: jest.fn(),
  };

  const req = { user: { sub: 'u1', tenant_id: 't1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssessmentsListController],
      providers: [
        { provide: GradesService, useValue: gradesService },
        { provide: GradesAssessmentsListService, useValue: listService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AssessmentsListController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('list', () => {
    it('delegates to listForPortal with tenant + search', async () => {
      listService.listForPortal.mockResolvedValue([{ id: 'a1' }]);
      const result = await controller.list(
        { search: 'Final', class_id: 'class-1' } as any,
        req,
      );
      expect(listService.listForPortal).toHaveBeenCalledWith(
        't1',
        'Final',
        'class-1',
        1,
        25,
        undefined,
        { userId: 'u1', roles: [] },
      );
      expect(result).toEqual([{ id: 'a1' }]);
    });

    it('passes undefined search through and falls back to empty tenant', async () => {
      listService.listForPortal.mockResolvedValue([]);
      await controller.list({} as any, { user: { sub: 'u1' } } as any);
      expect(listService.listForPortal).toHaveBeenCalledWith(
        '',
        undefined,
        undefined,
        1,
        25,
        undefined,
        { userId: 'u1', roles: [] },
      );
    });
  });

  describe('workflow', () => {
    it('delegates to workflowList with tenant', async () => {
      listService.workflowList.mockResolvedValue([{ id: 'a1' }]);
      const result = await controller.workflow(req);
      expect(listService.workflowList).toHaveBeenCalledWith('t1', {
        userId: 'u1',
        roles: [],
      });
      expect(result).toEqual([{ id: 'a1' }]);
    });

    it('falls back to empty tenant when missing', async () => {
      listService.workflowList.mockResolvedValue([]);
      await controller.workflow({ user: {} } as any);
      expect(listService.workflowList).toHaveBeenCalledWith('', {
        userId: undefined,
        roles: [],
      });
    });
  });

  describe('workflowStats', () => {
    it('delegates to workflowStats with tenant', async () => {
      listService.workflowStats.mockResolvedValue({
        total: 1,
        completed: 0,
        pending: 1,
        inReview: 0,
      });
      const result = await controller.workflowStats(req);
      expect(listService.workflowStats).toHaveBeenCalledWith('t1', {
        userId: 'u1',
        roles: [],
      });
      expect(result.total).toBe(1);
    });

    it('falls back to empty tenant when missing', async () => {
      listService.workflowStats.mockResolvedValue({
        total: 0,
        completed: 0,
        pending: 0,
        inReview: 0,
      });
      await controller.workflowStats({ user: {} } as any);
      expect(listService.workflowStats).toHaveBeenCalledWith('', {
        userId: undefined,
        roles: [],
      });
    });
  });

  describe('getGrades', () => {
    it('delegates to gradesService.getAssessmentGrades', async () => {
      gradesService.getAssessmentGrades.mockResolvedValue([{ id: 'g1' }]);
      const result = await controller.getGrades('a1', req);
      expect(gradesService.getAssessmentGrades).toHaveBeenCalledWith(
        'a1',
        't1',
        { userId: 'u1', roles: [] },
      );
      expect(result).toHaveLength(1);
    });

    it('falls back to empty tenant when missing', async () => {
      gradesService.getAssessmentGrades.mockResolvedValue([]);
      await controller.getGrades('a1', { user: {} } as any);
      expect(gradesService.getAssessmentGrades).toHaveBeenCalledWith('a1', '', {
        userId: undefined,
        roles: [],
      });
    });
  });

  describe('getScores', () => {
    it('delegates to gradesService.getAssessmentScores', async () => {
      gradesService.getAssessmentScores.mockResolvedValue([{ score: 80 }]);
      const result = await controller.getScores('a1', req);
      expect(gradesService.getAssessmentScores).toHaveBeenCalledWith(
        'a1',
        't1',
        { userId: 'u1', roles: [] },
      );
      expect(result).toEqual([{ score: 80 }]);
    });

    it('falls back to empty tenant when missing', async () => {
      gradesService.getAssessmentScores.mockResolvedValue([]);
      await controller.getScores('a1', { user: {} } as any);
      expect(gradesService.getAssessmentScores).toHaveBeenCalledWith('a1', '', {
        userId: undefined,
        roles: [],
      });
    });
  });
});
