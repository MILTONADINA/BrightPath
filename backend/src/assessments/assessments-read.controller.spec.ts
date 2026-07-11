import { Test, TestingModule } from '@nestjs/testing';
import { AssessmentsReadController } from './assessments-read.controller';
import { AssessmentsService } from './assessments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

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

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have GET methods', () => {
    expect(controller.findAll).toBeDefined();
    expect(controller.findOne).toBeDefined();
    expect(controller.getStatistics).toBeDefined();
    expect(controller.findGrades).toBeDefined();
  });

  describe('findAll', () => {
    it('should delegate with filters including type', async () => {
      mockAssessmentsService.findAll.mockResolvedValue([]);
      await controller.findAll('c1', 't1', 's1', 'draft', 'quiz', req);
      expect(mockAssessmentsService.findAll).toHaveBeenCalledWith('t1', {
        classId: 'c1',
        termId: 't1',
        subjectId: 's1',
        status: 'draft',
        type: 'quiz',
      });
    });

    it('falsy tenant', async () => {
      mockAssessmentsService.findAll.mockResolvedValue([]);
      await controller.findAll(
        undefined as any,
        undefined as any,
        undefined as any,
        undefined as any,
        undefined as any,
        { user: { sub: '', tenant_id: '' } } as any,
      );
      expect(mockAssessmentsService.findAll).toHaveBeenCalledWith('', {
        classId: undefined,
        termId: undefined,
        subjectId: undefined,
        status: undefined,
        type: undefined,
      });
    });
  });

  describe('findOne', () => {
    it('should return single assessment', async () => {
      mockAssessmentsService.findOne.mockResolvedValue({ id: 'a1' });
      const result = await controller.findOne('a1', req);
      expect(mockAssessmentsService.findOne).toHaveBeenCalledWith('a1', 't1');
      expect(result).toEqual({ id: 'a1' });
    });

    it('falsy tenant', async () => {
      mockAssessmentsService.findOne.mockResolvedValue({});
      await controller.findOne('a1', {
        user: { sub: '', tenant_id: '' },
      } as any);
      expect(mockAssessmentsService.findOne).toHaveBeenCalledWith('a1', '');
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
      );
      expect(result.average).toBe(75);
    });

    it('falsy tenant', async () => {
      mockAssessmentsService.getStatistics.mockResolvedValue({});
      await controller.getStatistics('a1', {
        user: { sub: '', tenant_id: '' },
      } as any);
      expect(mockAssessmentsService.getStatistics).toHaveBeenCalledWith(
        'a1',
        '',
      );
    });
  });

  describe('findGrades', () => {
    it('should return grades for assessment', async () => {
      mockAssessmentsService.findGrades.mockResolvedValue([{ id: 'g1' }]);
      const result = await controller.findGrades('a1', req);
      expect(mockAssessmentsService.findGrades).toHaveBeenCalledWith(
        'a1',
        't1',
      );
      expect(result).toEqual([{ id: 'g1' }]);
    });

    it('falsy tenant', async () => {
      mockAssessmentsService.findGrades.mockResolvedValue([]);
      await controller.findGrades('a1', {
        user: { sub: '', tenant_id: '' },
      } as any);
      expect(mockAssessmentsService.findGrades).toHaveBeenCalledWith('a1', '');
    });
  });
});
