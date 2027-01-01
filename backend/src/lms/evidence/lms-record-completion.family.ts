import { lmsDatabaseNow } from '../lms-database-clock.helper';
import type { EvidenceTx } from './lms-evidence-contract';
import {
  NO_CONTENT,
  recordRefused,
  type FamilyRules,
  type RecordContent,
  type RecordScope,
} from './lms-record.family';
import { completionLabels } from './lms-record-labels.helper';

const chain = (scope: RecordScope, content: RecordContent) => ({
  tenant_id: scope.tenantId,
  organization_id: scope.schoolId,
  course_id: content.course_id!,
  module_id: content.module_id!,
  learner_id: content.learner_id!,
});

const latest = (tx: EvidenceTx, scope: RecordScope, content: RecordContent) =>
  tx.lms_completion_evidence.findFirst({
    where: chain(scope, content),
    orderBy: { evidence_version: 'desc' },
    select: { evidence_version: true, revoked_at: true },
  });

/**
 * J186 / feature 67 FR-014. PROVISIONAL: no stored institution criterion exists,
 * so completion is a two-person staff attestation with an evidence reference.
 */
export const completionRules: FamilyRules = {
  async content(tx, scope, input) {
    const { course_id, module_id, learner_id } = input;
    if (!course_id || !module_id || !learner_id)
      recordRefused('LMS_RECORD_INPUT_INVALID');
    const offering = await tx.course_offerings.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.schoolId,
        course_id,
        is_active: true,
      },
      select: { id: true },
    });
    const unit = await tx.course_units.findFirst({
      where: {
        tenant_id: scope.tenantId,
        course_id,
        id: module_id,
        deleted_at: null,
      },
      select: { id: true },
    });
    const enrolled = await tx.course_enrollments.findFirst({
      where: {
        tenant_id: scope.tenantId,
        course_sections: { course_id },
        students: {
          organization_id: scope.schoolId,
          profile_id: learner_id,
          deleted_at: null,
        },
      },
      select: { id: true },
    });
    if (!offering || !unit || !enrolled)
      recordRefused('LMS_COMPLETION_OUTCOME_NOT_AVAILABLE');
    return { ...NO_CONTENT, course_id, module_id, learner_id };
  },
  subjectKey: (c) => `${c.course_id}:${c.module_id}:${c.learner_id}`,
  subjectPerson: (c) => c.learner_id,
  async currentVersion(tx, scope, content) {
    return (await latest(tx, scope, content))?.evidence_version ?? 0;
  },
  async publish(tx, scope, content, action, version) {
    const previous = await latest(tx, scope, content);
    if (action === 'withdraw' && (!previous || previous.revoked_at))
      recordRefused('LMS_RECORD_NOTHING_TO_WITHDRAW');
    // Database clock, after the school lock (FR-014.a).
    const now = await lmsDatabaseNow(tx);
    const row = await tx.lms_completion_evidence.create({
      data: {
        ...chain(scope, content),
        operation_id: 'lms.completion.evidence.record',
        evidence_version: version,
        source: 'staff_attested',
        revoked_at: action === 'withdraw' ? now : null,
        created_at: now,
      },
    });
    return row.id;
  },
  labels: completionLabels,
};
