import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalGradeReleaseController } from './principal-grade-release.controller';
import { PrincipalGradeReleaseService } from './principal-grade-release.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';

describe('PrincipalGradeReleaseController', () => {
  let controller: PrincipalGradeReleaseController;

  const mockService = {
    currentTerm: jest.fn().mockResolvedValue({ id: 't1' }),
    termAssessments: jest.fn().mockResolvedValue([{ id: 'a1' }]),
    gradeStats: jest
      .fn()
      .mockResolvedValue([{ assessment_id: 'a1', entered_count: 3 }]),
    activeStudentCount: jest.fn().mockResolvedValue({ count: 12 }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PrincipalGradeReleaseController],
      providers: [
        { provide: PrincipalGradeReleaseService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PrincipalGradeReleaseController>(
      PrincipalGradeReleaseController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  const organizationScope = {
    tenantWide: false,
    organizationIds: ['school-1'],
  };
  const req = { user: { sub: 'user-1' }, organizationScope } as any;
  const termId = '11111111-1111-1111-1111-111111111111';

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('admits the advertised academic deputy grade-release workflow', () => {
    for (const handler of [
      PrincipalGradeReleaseController.prototype.currentTerm,
      PrincipalGradeReleaseController.prototype.termAssessments,
      PrincipalGradeReleaseController.prototype.gradeStats,
      PrincipalGradeReleaseController.prototype.activeStudentCount,
    ]) {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toContain(
        'deputy_academics',
      );
    }
  });

  it('delegates currentTerm with the JWT subject', async () => {
    await expect(controller.currentTerm(req)).resolves.toEqual({ id: 't1' });
    expect(mockService.currentTerm).toHaveBeenCalledWith(
      'user-1',
      organizationScope,
    );
  });

  it('delegates termAssessments with subject and termId', async () => {
    await expect(controller.termAssessments(termId, req)).resolves.toEqual([
      { id: 'a1' },
    ]);
    expect(mockService.termAssessments).toHaveBeenCalledWith(
      'user-1',
      termId,
      organizationScope,
    );
  });

  it('delegates gradeStats with subject and termId', async () => {
    await expect(controller.gradeStats(termId, req)).resolves.toEqual([
      { assessment_id: 'a1', entered_count: 3 },
    ]);
    expect(mockService.gradeStats).toHaveBeenCalledWith(
      'user-1',
      termId,
      organizationScope,
    );
  });

  it('delegates activeStudentCount with the JWT subject', async () => {
    await expect(controller.activeStudentCount(req)).resolves.toEqual({
      count: 12,
    });
    expect(mockService.activeStudentCount).toHaveBeenCalledWith(
      'user-1',
      organizationScope,
    );
  });
});
