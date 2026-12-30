import { RETAINED_RECORD_CLASSES } from './gdpr-erasure-case.guard';
import type { emptyErasureCounts } from './gdpr-membership-release.helper';

type ErasureCounts = ReturnType<typeof emptyErasureCounts>;

/**
 * Why clinical history is kept. Stated as an engineering control, never as a
 * legal conclusion: whether and when it may be deleted is a per-country legal
 * question for counsel (LB-08, docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md).
 */
export const CLINICAL_HISTORY_RESTRICTION_REASON =
  'Clinical history is append-only by design and is not deleted. Deletion is ' +
  'deferred pending counsel (LB-08). Until then it is kept under restriction: ' +
  'withheld from every ordinary read, list, export, report and search.';

/** The per-data-class retained-under-restriction part of the erasure outcome. */
export function restrictedRecordClasses(counts: ErasureCounts) {
  return [
    {
      dataClass: 'clinical_history',
      records: counts.clinicVisitsRestricted,
      reason: CLINICAL_HISTORY_RESTRICTION_REASON,
    },
  ];
}

/** The completion audit fact's description: erased, retained and restricted. */
export function erasureAuditDescription(
  reason: string | null,
  c: ErasureCounts,
): string {
  return (
    `Data erasure completed. Reason: ${reason ?? 'Not provided'}. ` +
    `Roles revoked: ${c.rolesRevoked}, Sessions revoked: ${c.sessionsRevoked}, ` +
    `Students anonymized: ${c.studentsAnonymized}, Enrollments: ${c.enrollmentsSoftDeleted}, ` +
    `Medical: ${c.medicalRecordsErased}, Clinic visits erased: ${c.clinicVisitsErased}, ` +
    `Immunizations: ${c.immunizationRecordsErased}, Notifications: ${c.notificationsDeleted}, ` +
    `Consents revoked: ${c.consentsRevoked}. ` +
    `Retained: ${RETAINED_RECORD_CLASSES.join(', ')}. ` +
    `Restricted (retained, not deleted): clinical_history ${c.clinicVisitsRestricted} ` +
    `clinic visits; ${CLINICAL_HISTORY_RESTRICTION_REASON}`
  );
}

/** Requester-facing outcome: never claims that everything was deleted. */
export function erasureOutcome(counts: ErasureCounts) {
  return {
    success: true,
    message:
      counts.clinicVisitsRestricted > 0
        ? 'Data erasure completed with exceptions: some records were retained, ' +
          'and clinical history was kept under restriction, not deleted'
        : 'Data erasure completed with exceptions: some records were retained',
    counts,
    retained: RETAINED_RECORD_CLASSES,
    restricted: restrictedRecordClasses(counts),
  };
}
