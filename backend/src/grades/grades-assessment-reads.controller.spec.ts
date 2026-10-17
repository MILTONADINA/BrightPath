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
  const req = {
    user: { sub: 'user-1', tenant_id: 't1' },
    authorizedRoles: ['teacher'],
  } as never;
  const caller = { userId: 'user-1', roles: ['teacher'] };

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

  const U1 = '11111111-1111-4111-8111-111111111111';
  const U2 = '22222222-2222-4222-8222-222222222222';
  const U3 = '33333333-3333-4333-8333-333333333333';

  it('splits/trims the comma-separated UUIDs and forwards the caller tenant', () => {
    mockService.gradesByAssessments.mockResolvedValue([]);
    controller.gradesByAssessments(`${U1}, ${U2} ,,${U3}`, req);
    expect(mockService.gradesByAssessments).toHaveBeenCalledWith(
      't1',
      [U1, U2, U3],
      caller,
    );
  });

  it('rejects a non-UUID assessmentIds token with 400', () => {
    expect(() =>
      controller.gradesByAssessments(`${U1},not-a-uuid`, req),
    ).toThrow('assessmentIds must be UUIDs');
    expect(mockService.gradesByAssessments).not.toHaveBeenCalled();
  });

  it('treats a missing assessmentIds param as an empty list', () => {
    mockService.gradesByAssessments.mockResolvedValue([]);
    controller.gradesByAssessments(undefined, req);
    expect(mockService.gradesByAssessments).toHaveBeenCalledWith(
      't1',
      [],
      caller,
    );
  });

  it('forwards classSectionId + subjectId + tenant for counts', () => {
    mockService.gradeCountsByAssessment.mockResolvedValue({});
    controller.gradeCountsByAssessment('cs1', 'sub1', req);
    expect(mockService.gradeCountsByAssessment).toHaveBeenCalledWith(
      't1',
      'cs1',
      'sub1',
      caller,
    );
  });
});
