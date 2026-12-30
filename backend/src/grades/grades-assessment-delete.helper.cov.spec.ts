import { deleteGradesAssessment } from './grades-assessment-delete.helper';
import { ErrorCode } from '../common/errors/error-codes';

jest.mock('../assessments/assessment-delete-guard', () => ({
  deleteAssessmentWithoutGrades: jest.fn(
    (_prisma: unknown, id: string, _tenant: string, notFound: () => Error) => {
      throw notFound();
    },
  ),
}));

describe('deleteGradesAssessment', () => {
  it('names a missing assessment with the grades error code', () => {
    expect(() =>
      deleteGradesAssessment({} as never, 'assess-1', 'tenant-1'),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.GRADE_ASSESSMENT_NOT_FOUND,
        details: { assessmentId: 'assess-1' },
      }),
    );
  });
});
