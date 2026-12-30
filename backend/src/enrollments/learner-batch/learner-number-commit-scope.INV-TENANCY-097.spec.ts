import {
  asPrisma,
  matches,
  type Row,
} from '../../common/testing/in-memory-where';
import { commitLearnerBatchItem } from './learner-batch-item-commit.helper';
import {
  itemContext,
  itemTx,
  GRADE,
  SECTION,
  TENANT,
  SCHOOL,
  OTHER_SCHOOL,
} from './learner-batch.spec-helper';

/**
 * Evaluate the real commit WHERE; an unconditional stub would hide this bug.
 * Creation remains a double: this proves read scope, not tenant-wide uniqueness.
 */
function scopedTx(rows: Row[], incompleteIdentity = false) {
  const tx = itemTx();
  if (incompleteIdentity) {
    tx.learner_batch_items.findFirst.mockResolvedValue({
      item_index: 0,
      learner_number: 'LN-0',
      first_name: '',
      last_name: '',
      grade_level_id: GRADE,
      class_section_id: SECTION,
      date_of_birth: null,
      gender: null,
      outcome: 'pending',
    });
  }
  tx.students.findFirst.mockImplementation(({ where }: { where: Row }) =>
    Promise.resolve(rows.find((row) => matches(row, where)) ?? null),
  );
  return tx;
}

function learner(tenantId = TENANT, organizationId = SCHOOL) {
  return {
    id: 'student-existing',
    tenant_id: tenantId,
    organization_id: organizationId,
    admission_number: 'LN-0',
    current_status: 'active',
    deleted_at: null,
  };
}

async function commit(tx: ReturnType<typeof scopedTx>, learnerOnly: boolean) {
  await commitLearnerBatchItem(asPrisma(tx), itemContext({ learnerOnly }), 0);
  const write: { data: Record<string, unknown> } =
    tx.learner_batch_items.updateMany.mock.calls[0][0];
  return write.data;
}

describe('R3-tenancy-01 / INV-TENANCY-097 learner-number commit read scope', () => {
  it.each([false, true])(
    'does not read sibling or foreign learners at commit (learnerOnly=%s)',
    async (learnerOnly) => {
      for (const row of [
        learner(TENANT, OTHER_SCHOOL),
        learner('foreign-tenant', SCHOOL),
      ]) {
        const tx = scopedTx([row]);
        const decision = await commit(tx, learnerOnly);
        expect(decision).toMatchObject({
          outcome: 'committed',
          error_code: null,
          student_id: 'student-new',
        });
        expect(tx.students.findFirst).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              tenant_id: TENANT,
              organization_id: SCHOOL,
              admission_number: 'LN-0',
            },
          }),
        );
        expect(tx.students.create).toHaveBeenCalledTimes(1);
      }
    },
  );

  it.each([false, true])(
    'missing identity gives the same refusal for sibling and absent numbers (learnerOnly=%s)',
    async (learnerOnly) => {
      for (const rows of [[learner(TENANT, OTHER_SCHOOL)], []]) {
        const tx = scopedTx(rows, true);
        expect(await commit(tx, learnerOnly)).toMatchObject({
          outcome: 'rejected',
          error_code: 'ENROLMENT.BATCH.FIELDS_REQUIRED',
          student_id: null,
          enrollment_id: null,
        });
        expect(tx.students.create).not.toHaveBeenCalled();
        expect(tx.student_enrollments.create).not.toHaveBeenCalled();
      }
    },
  );

  it.each([false, true])(
    'preserves same-school existing-learner behavior (learnerOnly=%s)',
    async (learnerOnly) => {
      const tx = scopedTx([learner()]);
      expect(await commit(tx, learnerOnly)).toMatchObject({
        outcome: learnerOnly ? 'conflicted' : 'committed',
        student_id: learnerOnly ? null : 'student-existing',
      });
      expect(tx.students.create).not.toHaveBeenCalled();
      expect(tx.student_enrollments.create).toHaveBeenCalledTimes(
        learnerOnly ? 0 : 1,
      );
    },
  );
});
