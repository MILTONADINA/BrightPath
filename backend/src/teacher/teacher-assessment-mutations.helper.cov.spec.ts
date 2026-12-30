jest.mock('../assessments/assessment-ownership', () => ({
  assertCallerCanMutateAssessment: jest.fn(),
}));
jest.mock('../assessments/assessment-delete-guard', () => ({
  deleteAssessmentWithoutGrades: jest.fn(
    async (_prisma, _id, _tenant, notFound: () => Error) => {
      throw notFound();
    },
  ),
}));

import { NotFoundException } from '@nestjs/common';
import { deleteAssessmentWithoutGrades } from '../assessments/assessment-delete-guard';
import { deleteTeacherAssessment } from './teacher-assessment-mutations.helper';

describe('deleteTeacherAssessment', () => {
  it('builds the not-found error inside the grade guard', async () => {
    const prisma = {
      assessments: {
        findFirst: jest.fn().mockResolvedValue({
          class_section_id: 'sec-1',
          subject_id: 'sub-1',
        }),
      },
    };
    await expect(
      deleteTeacherAssessment(prisma as never, 'assess-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(deleteAssessmentWithoutGrades).toHaveBeenCalledWith(
      prisma,
      'assess-1',
      'tenant-1',
      expect.any(Function),
      { class_section_id: 'sec-1', subject_id: 'sub-1' },
    );
  });
});
