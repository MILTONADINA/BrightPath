import { commitLearnerBatchItem } from './learner-batch-item-commit.helper';
import { validateLearnerBatchItems } from './learner-batch-validate.helper';
import {
  GRADE,
  SCHOOL,
  SECTION,
  TENANT,
  YEAR,
  itemContext,
  itemTx,
  rosterItem,
  validationPrisma,
} from './learner-batch.spec-helper';

const scope = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  academicYearId: YEAR,
};

function pendingItem(over: Record<string, unknown> = {}) {
  return {
    item_index: 0,
    learner_number: 'LN-1',
    first_name: 'First1',
    last_name: 'Last1',
    grade_level_id: GRADE,
    class_section_id: SECTION,
    date_of_birth: null,
    gender: null,
    outcome: 'pending',
    ...over,
  };
}

describe('BP-LEARNER-ONBOARD-BATCH-001 FR-006 minimum learner data', () => {
  it('BP-LEARNER-ONBOARD-BATCH-001 FR-006 a learner number not on record with name and cohort is pending without date of birth or sex', async () => {
    const prisma = validationPrisma();
    const [finding] = await validateLearnerBatchItems(prisma as never, scope, [
      rosterItem(1, { date_of_birth: undefined, gender: undefined }),
    ]);

    expect(finding.outcome).toBe('pending');
    expect(finding.validation_code).toBeNull();
    expect(finding.error_code).toBeNull();
  });

  it('BP-LEARNER-ONBOARD-BATCH-001 FR-006 commit creates the learner with null date of birth and sex, never a fabricated value', async () => {
    const tx = itemTx({ item: pendingItem() });
    await expect(
      commitLearnerBatchItem(tx as never, itemContext(), 0),
    ).resolves.toBe('committed');

    expect(tx.students.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          admission_number: 'LN-1',
          first_name: 'First1',
          last_name: 'Last1',
          date_of_birth: null,
          gender: null,
        }),
      }),
    );
    const data = tx.students.create.mock.calls[0][0].data;
    expect(data.date_of_birth).toBeNull();
    expect(data.gender).toBeNull();
  });

  it('BP-LEARNER-ONBOARD-BATCH-001 FR-006 a supplied date of birth and sex are still stored', async () => {
    const dob = new Date('2015-01-01T00:00:00.000Z');
    const tx = itemTx({
      item: pendingItem({ date_of_birth: dob, gender: 'male' }),
    });
    await expect(
      commitLearnerBatchItem(tx as never, itemContext(), 0),
    ).resolves.toBe('committed');

    const data = tx.students.create.mock.calls[0][0].data;
    expect(data.date_of_birth).toBe(dob);
    expect(data.gender).toBe('male');
  });

  it('BP-LEARNER-ONBOARD-BATCH-001 FR-006 a row without a learner number or a name is still refused', async () => {
    const prisma = validationPrisma();
    const findings = await validateLearnerBatchItems(prisma as never, scope, [
      rosterItem(1, { learner_number: '   ' }),
      rosterItem(2, { first_name: '' }),
      rosterItem(3, { last_name: '  ' }),
    ]);

    expect(findings.map((f) => f.outcome)).toEqual([
      'rejected',
      'rejected',
      'rejected',
    ]);
    expect(findings.map((f) => f.error_code)).toEqual([
      'ENROLMENT.BATCH.FIELDS_REQUIRED',
      'ENROLMENT.BATCH.FIELDS_REQUIRED',
      'ENROLMENT.BATCH.FIELDS_REQUIRED',
    ]);

    const tx = itemTx({
      item: pendingItem({
        learner_number: ' ',
        first_name: '  ',
        last_name: '',
      }),
    });
    await expect(
      commitLearnerBatchItem(tx as never, itemContext(), 0),
    ).resolves.toBe('rejected');
    expect(
      tx.learner_batch_items.updateMany.mock.calls[0][0].data.error_code,
    ).toBe('ENROLMENT.BATCH.FIELDS_REQUIRED');
    expect(tx.students.create).not.toHaveBeenCalled();
  });
});
