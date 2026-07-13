import { Test, TestingModule } from '@nestjs/testing';
import { GradesAcademicReportsController } from './grades-academic-reports.controller';
import { GradesAcademicReportsService } from './grades-academic-reports.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('GradesAcademicReportsController', () => {
  let controller: GradesAcademicReportsController;
  const service = {
    assessmentCoverage: jest.fn().mockResolvedValue([]),
    programRequirements: jest.fn().mockResolvedValue([]),
    recentGradesWithAssessments: jest.fn().mockResolvedValue([]),
  };
  const req = { user: { sub: 'user-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesAcademicReportsController],
      providers: [{ provide: GradesAcademicReportsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(GradesAcademicReportsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('assessmentCoverage delegates with caller + classId', async () => {
    await controller.assessmentCoverage({ classId: 'c1' }, req);
    expect(service.assessmentCoverage).toHaveBeenCalledWith('user-1', 'c1');
  });

  it('assessmentCoverage passes undefined classId when omitted', async () => {
    await controller.assessmentCoverage({}, req);
    expect(service.assessmentCoverage).toHaveBeenCalledWith(
      'user-1',
      undefined,
    );
  });

  it('programRequirements delegates with caller + programId', async () => {
    await controller.programRequirements({ programId: 'p1' }, req);
    expect(service.programRequirements).toHaveBeenCalledWith('user-1', 'p1');
  });

  it('withAssessments delegates with caller + studentId + limit', async () => {
    await controller.withAssessments('stu-1', { limit: 3 }, req);
    expect(service.recentGradesWithAssessments).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      3,
    );
  });

  it('withAssessments defaults limit to 5', async () => {
    await controller.withAssessments('stu-1', {}, req);
    expect(service.recentGradesWithAssessments).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      5,
    );
  });
});
