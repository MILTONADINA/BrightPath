import { validateLearnerBatchItems } from './learner-batch-validate.helper';
import { commitLearnerBatchItem } from './learner-batch-item-commit.helper';
import {
  OTHER_SCHOOL,
  SCHOOL,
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

describe('Feature 96 FR-001 (BP-BLUEPRINT-0472-001): one stable identity and one outcome per learner item', () => {
  it('keys items by school learner number: a later repeat in the batch is skipped_duplicate', async () => {
    const findings = await validateLearnerBatchItems(
      validationPrisma() as never,
      scope,
      [rosterItem(1), rosterItem(2), rosterItem(1, { first_name: 'Other' })],
    );
    expect(findings.map((f) => f.outcome)).toEqual([
      'pending',
      'pending',
      'skipped_duplicate',
    ]);
    expect(findings[2]).toMatchObject({
      duplicate_of_index: 0,
      error_code: 'ENROLMENT.BATCH.DUPLICATE_LEARNER_NUMBER',
    });
  });

  it('never merges by name: same name under a different learner number stays a separate item', async () => {
    const findings = await validateLearnerBatchItems(
      validationPrisma() as never,
      scope,
      [
        rosterItem(1),
        rosterItem(2, { first_name: 'First1', last_name: 'Last1' }),
      ],
    );
    expect(findings.map((f) => f.duplicate_of_index)).toEqual([null, null]);
    expect(findings.every((f) => f.outcome === 'pending')).toBe(true);
  });

  it('reconciles to an existing learner of this school only when status permits, else conflicted', async () => {
    const findings = await validateLearnerBatchItems(
      validationPrisma({
        students: [
          { admission_number: 'LN-1', current_status: 'active' },
          { admission_number: 'LN-2', current_status: 'graduated' },
          {
            admission_number: 'LN-3',
            current_status: 'active',
            organization_id: OTHER_SCHOOL,
          },
        ],
      }) as never,
      scope,
      [rosterItem(1), rosterItem(2), rosterItem(3)],
    );
    expect(findings.map((f) => f.outcome)).toEqual([
      'pending',
      'conflicted',
      'conflicted',
    ]);
  });

  it('persists a committed outcome with an effect id, the learner id and the membership id', async () => {
    const tx = itemTx();
    const outcome = await commitLearnerBatchItem(tx as never, itemContext(), 0);
    expect(outcome).toBe('committed');
    const data = tx.learner_batch_items.updateMany.mock.calls[0][0].data;
    expect(data).toMatchObject({
      outcome: 'committed',
      student_id: 'student-new',
      enrollment_id: 'enr-new',
    });
    expect(data.effect_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('does not re-apply an item that is already terminal', async () => {
    const tx = itemTx({ item: null });
    await expect(
      commitLearnerBatchItem(tx as never, itemContext(), 0),
    ).resolves.toBeNull();
    expect(tx.student_enrollments.create).not.toHaveBeenCalled();
  });
});
