import { commitLearnerBatchItem } from './learner-batch-item-commit.helper';
import {
  GRADE,
  itemContext,
  itemTx,
  SCHOOL,
  SECTION,
  YEAR,
} from './learner-batch.spec-helper';

function pendingItem(over: Record<string, unknown> = {}) {
  return {
    item_index: 0,
    learner_number: 'LN-0',
    first_name: 'First0',
    last_name: 'Last0',
    grade_level_id: GRADE,
    class_section_id: SECTION,
    date_of_birth: new Date('2015-01-01'),
    gender: 'female',
    outcome: 'pending',
    ...over,
  };
}

describe('learner batch item commit refusals', () => {
  it('conflicts when the learner belongs to another school', async () => {
    const tx = itemTx({
      learner: {
        id: 'student-1',
        organization_id: 'other-school',
        current_status: 'active',
        deleted_at: null,
      },
    });
    await expect(
      commitLearnerBatchItem(tx as never, itemContext(), 0),
    ).resolves.toBe('conflicted');
    expect(
      tx.learner_batch_items.updateMany.mock.calls[0][0].data.error_code,
    ).toBe('ENROLMENT.BATCH.LEARNER_CONFLICT');
  });

  it('commits a new learner who is missing date of birth or gender with both null (FR-006)', async () => {
    const tx = itemTx({
      item: pendingItem({ date_of_birth: null, gender: null }),
    });
    await expect(
      commitLearnerBatchItem(tx as never, itemContext(), 0),
    ).resolves.toBe('committed');
    expect(tx.students.create.mock.calls[0][0].data).toMatchObject({
      date_of_birth: null,
      gender: null,
    });
  });

  it('rejects a new learner who is missing a name (FR-006 minimum identity)', async () => {
    const tx = itemTx({ item: pendingItem({ first_name: '' }) });
    await expect(
      commitLearnerBatchItem(tx as never, itemContext(), 0),
    ).resolves.toBe('rejected');
    expect(
      tx.learner_batch_items.updateMany.mock.calls[0][0].data.error_code,
    ).toBe('ENROLMENT.BATCH.FIELDS_REQUIRED');
  });

  it('conflicts when the learner already has an enrolment in the year', async () => {
    const tx = itemTx({
      learner: {
        id: 'student-1',
        organization_id: SCHOOL,
        current_status: 'active',
        deleted_at: null,
      },
      activeEnrollment: true,
    });
    await expect(
      commitLearnerBatchItem(tx as never, itemContext(), 0),
    ).resolves.toBe('conflicted');
    expect(
      tx.learner_batch_items.updateMany.mock.calls[0][0].data.error_code,
    ).toBe('ENROLMENT.BATCH.ENROLMENT_EXISTS');
    expect(tx.student_enrollments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: itemContext().tenantId,
          student_id: 'student-1',
        }),
      }),
    );
  });

  it('rejects a section locked to a different academic year', async () => {
    const tx = itemTx();
    tx.$queryRaw.mockResolvedValue([
      {
        id: SECTION,
        capacity: 40,
        grade_level_id: GRADE,
        academic_year_id: 'year-other',
        is_active: true,
      },
    ]);
    await expect(
      commitLearnerBatchItem(tx as never, itemContext(), 0),
    ).resolves.toBe('rejected');
    expect(tx.grade_levels.findFirst).not.toHaveBeenCalled();
    expect(YEAR).not.toBe('year-other');
  });
});
