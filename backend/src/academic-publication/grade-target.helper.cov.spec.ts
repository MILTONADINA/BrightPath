import { ErrorCode } from '../common/errors/error-codes';
import { loadRosterLearnerIds } from './grade-target.helper';

describe('loadRosterLearnerIds', () => {
  it('refuses a cohort larger than the completeness cap', async () => {
    const rows = Array.from({ length: 501 }, (_, i) => ({
      student_id: `s-${i}`,
    }));
    const db = {
      student_enrollments: { findMany: jest.fn().mockResolvedValue(rows) },
    };
    await expect(
      loadRosterLearnerIds(
        db as never,
        { tenantId: 't', organizationId: 'o' } as never,
        {} as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.GRADE_SUBMISSION_INCOMPLETE });
  });
});
