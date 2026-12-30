import { AssessmentsGradesService } from './assessments-grades.service';
import { assertCallerCanMutateAssessment } from './assessment-ownership';
import { deleteAssessmentWithoutGrades } from './assessment-delete-guard';

jest.mock('./assessment-ownership', () => ({
  assertCallerCanMutateAssessment: jest.fn().mockResolvedValue(['admin']),
}));
jest.mock('./assessment-delete-guard', () => ({
  approvalDeleteGuard: jest.fn().mockReturnValue(undefined),
  deleteAssessmentWithoutGrades: jest.fn().mockResolvedValue({ deleted: true }),
}));

describe('AssessmentsGradesService.delete', () => {
  it('authorises the caller before deleting', async () => {
    const assessment = { id: 'as-1', status: 'DRAFT', tenant_id: 'tenant-1' };
    const prisma = {
      assessments: { findFirst: jest.fn().mockResolvedValue(assessment) },
    };
    const service = new AssessmentsGradesService(prisma as never);
    await expect(
      service.delete('as-1', 'tenant-1', {
        userId: 'actor-1',
        roles: ['teacher'],
      } as never),
    ).resolves.toEqual({
      deleted: true,
    });
    expect(assertCallerCanMutateAssessment).toHaveBeenCalledWith(
      prisma,
      assessment,
      'tenant-1',
      expect.objectContaining({ userId: 'actor-1' }),
    );
    expect(deleteAssessmentWithoutGrades).toHaveBeenCalled();
  });
});
