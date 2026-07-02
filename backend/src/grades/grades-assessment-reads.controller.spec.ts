import { Test, TestingModule } from '@nestjs/testing';
import { GradesAssessmentReadsController } from './grades-assessment-reads.controller';
import { GradesAssessmentReadsService } from './grades-assessment-reads.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('GradesAssessmentReadsController', () => {
  let controller: GradesAssessmentReadsController;
  const mockService = {
    gradesByAssessments: jest.fn(),
    gradeCountsByAssessment: jest.fn(),
  };
  const req = { user: { tenant_id: 't1' } } as never;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesAssessmentReadsController],
      providers: [
        { provide: GradesAssessmentReadsService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(GradesAssessmentReadsController);
  });

  it('splits the comma-separated assessmentIds and forwards the caller tenant', () => {
    mockService.gradesByAssessments.mockResolvedValue([]);
    controller.gradesByAssessments('a1, a2 ,,a3', req);
    expect(mockService.gradesByAssessments).toHaveBeenCalledWith('t1', [
      'a1',
      'a2',
      'a3',
    ]);
  });

  it('treats a missing assessmentIds param as an empty list', () => {
    mockService.gradesByAssessments.mockResolvedValue([]);
    controller.gradesByAssessments(undefined, req);
    expect(mockService.gradesByAssessments).toHaveBeenCalledWith('t1', []);
  });

  it('forwards classSectionId + subjectId + tenant for counts', () => {
    mockService.gradeCountsByAssessment.mockResolvedValue({});
    controller.gradeCountsByAssessment('cs1', 'sub1', req);
    expect(mockService.gradeCountsByAssessment).toHaveBeenCalledWith(
      't1',
      'cs1',
      'sub1',
    );
  });
});
