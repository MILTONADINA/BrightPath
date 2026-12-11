import { asPrisma } from '../../common/testing/in-memory-where';
import { table } from '../../auth/school-existence-opacity.spec-helper';
import { validateLearnerBatchItems } from './learner-batch-validate.helper';
import {
  rosterItem,
  validationPrisma,
  TENANT,
  SCHOOL,
  OTHER_SCHOOL,
  YEAR,
} from './learner-batch.spec-helper';

describe('SEC-070 learner-number validation is not a sibling-school oracle', () => {
  it.each([false, true])(
    'hides sibling and foreign numbers like absent numbers (learnerOnly=%s)',
    async (learnerOnly) => {
      const rows = [
        {
          admission_number: 'LN-1',
          tenant_id: TENANT,
          organization_id: OTHER_SCHOOL,
          current_status: 'active',
          deleted_at: null,
        },
        {
          admission_number: 'LN-2',
          tenant_id: 'foreign',
          organization_id: OTHER_SCHOOL,
          current_status: 'active',
          deleted_at: null,
        },
        {
          admission_number: 'LN-4',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          current_status: 'withdrawn',
          deleted_at: null,
        },
      ];
      const db = { ...validationPrisma(), students: table(rows) };
      const results = await Promise.all(
        [1, 2, 3, 4].map((n) =>
          validateLearnerBatchItems(
            asPrisma(db),
            {
              tenantId: TENANT,
              organizationId: SCHOOL,
              academicYearId: YEAR,
              learnerOnly,
            },
            [rosterItem(n)],
          ),
        ),
      );
      expect(results[0]).toEqual(results[2]);
      expect(results[1]).toEqual(results[2]);
      expect(results[2][0]).toMatchObject({
        outcome: 'pending',
        validation_code: null,
        error_code: null,
      });
      expect(results[3][0]).toMatchObject({
        outcome: 'conflicted',
        validation_code: 'ENROLMENT.BATCH.LEARNER_CONFLICT',
      });
      expect(db.students.create).not.toHaveBeenCalled();
      expect(db.student_enrollments.create).not.toHaveBeenCalled();
      expect(db.student_enrollments.createMany).not.toHaveBeenCalled();
    },
  );
});
