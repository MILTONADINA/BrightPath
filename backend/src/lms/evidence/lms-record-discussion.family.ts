import {
  NO_CONTENT,
  recordRefused,
  type FamilyRules,
  type RecordScope,
} from './lms-record.family';
import type { EvidenceTx } from './lms-evidence-contract';

const where = (scope: RecordScope) => ({
  tenant_id: scope.tenantId,
  organization_id: scope.schoolId,
});

/** J183 / feature 67 FR-003, FR-008: the school's own two values, never defaults. */
export const discussionRules: FamilyRules = {
  content: (_tx, _scope, input) => {
    const days = input.appeal_window_days;
    const hides = input.quarantine_hides_descendants;
    if (!days || days < 1 || typeof hides !== 'boolean')
      recordRefused('LMS_RECORD_INPUT_INVALID');
    return Promise.resolve({
      ...NO_CONTENT,
      appeal_window_days: days,
      quarantine_hides_descendants: hides,
    });
  },
  subjectKey: () => 'policy',
  subjectPerson: () => null,
  async currentVersion(tx: EvidenceTx, scope) {
    const row = await tx.lms_discussion_policy_versions.findFirst({
      where: where(scope),
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    return row?.version ?? 0;
  },
  // A withdrawal is a signed version with no values: dependents refuse.
  async publish(tx, scope, content, action, version) {
    const set = action === 'set';
    const row = await tx.lms_discussion_policy_versions.create({
      data: {
        ...where(scope),
        operation_id: 'lms.discussion.policy.publish',
        version,
        appeal_window_days: set ? content.appeal_window_days : null,
        quarantine_hides_descendants: set
          ? content.quarantine_hides_descendants
          : null,
        signed_by: scope.personId,
        signed_at: new Date(),
      },
    });
    return row.id;
  },
  labels: (_tx, _scope, rows) =>
    Promise.resolve(
      rows.map(
        (row) =>
          `Appeal window ${row.appeal_window_days} days; quarantine ${
            row.quarantine_hides_descendants ? 'hides' : 'keeps'
          } replies`,
      ),
    ),
};
