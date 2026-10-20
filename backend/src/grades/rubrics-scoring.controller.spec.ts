import { Test, TestingModule } from '@nestjs/testing';
import { RubricsScoringController } from './rubrics-scoring.controller';
import { RubricsScoringService } from './rubrics-scoring.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SaveRubricScoreDto } from './dto/save-rubric-score.dto';
import { UnauthorizedException } from '@nestjs/common';

describe('RubricsScoringController', () => {
  let controller: RubricsScoringController;

  const mockScoringService = {
    listScores: jest.fn(),
    saveScore: jest.fn(),
    calculate: jest.fn(),
  };

  const req = {
    user: { sub: 'u1', tenant_id: 't1' },
    userRoles: ['teacher'],
  } as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RubricsScoringController],
      providers: [
        { provide: RubricsScoringService, useValue: mockScoringService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<RubricsScoringController>(RubricsScoringController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates listScores with the submission id and JWT subject', async () => {
    mockScoringService.listScores.mockResolvedValue([]);
    const result = await controller.listScores('s1', req);
    expect(mockScoringService.listScores).toHaveBeenCalledWith('s1', 'u1', [
      'teacher',
    ]);
    expect(result).toEqual([]);
  });

  it('delegates saveScore with the submission id, dto, JWT subject and roles', async () => {
    mockScoringService.saveScore.mockResolvedValue({ id: 'sc1' });
    const dto = { criteria_id: 'c1', points_awarded: 5 } as SaveRubricScoreDto;
    const result = await controller.saveScore('s1', dto, req);
    expect(mockScoringService.saveScore).toHaveBeenCalledWith('s1', dto, 'u1', [
      'teacher',
    ]);
    expect(result).toEqual({ id: 'sc1' });
  });

  it('passes an empty roles array when userRoles is absent', async () => {
    mockScoringService.saveScore.mockResolvedValue({ id: 'sc1' });
    const dto = { criteria_id: 'c1', points_awarded: 5 } as SaveRubricScoreDto;
    const noRoles = {
      user: { sub: 'u1' },
    } as unknown as AuthenticatedRequest;
    await controller.saveScore('s1', dto, noRoles);
    expect(mockScoringService.saveScore).toHaveBeenCalledWith(
      's1',
      dto,
      'u1',
      [],
    );
  });

  it('delegates calculate with the submission id and JWT subject', async () => {
    mockScoringService.calculate.mockResolvedValue({ totalScore: 10 });
    const result = await controller.calculate('s1', req);
    expect(mockScoringService.calculate).toHaveBeenCalledWith('s1', 'u1', [
      'teacher',
    ]);
    expect(result).toEqual({ totalScore: 10 });
  });

  it('rejects with 401 and never calls the service when the subject is absent on the JWT', async () => {
    const noSub = { user: {} } as unknown as AuthenticatedRequest;
    await expect(async () => controller.calculate('s1', noSub)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(mockScoringService.calculate).not.toHaveBeenCalled();
  });
});
