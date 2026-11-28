import { Prisma } from '@prisma/client';

/** The one restriction reason clinic_visits_restriction_pair admits (20261128103000). */
export const CLINICAL_RESTRICTION_REASON = 'ERASURE_GUARDED_HISTORY';

/**
 * Erase the subject's clinical records, except clinical history the platform
 * cannot delete, which is RESTRICTED instead (owner decision 2026-11-28).
 *
 * Real child medical PII lives in `student_medical_records` (encrypted at
 * rest); `medical_records` is a dead/unused table. The encrypted rows and
 * `immunization_records` are deleted outright, in the SAME transaction as the
 * rest of the erasure.
 *
 * A `clinic_visits` row with a `clinic_visit_versions` or `clinic_visit_intents`
 * row (every visit the API created) is guarded history: deleting it cascades
 * into an append-only trigger that always raises, and feature 07 says a
 * minor's health data is "history retained, never cascade-deleted". Such a
 * visit is kept, marked restricted_at / restriction_reason, and withheld from
 * every ordinary read; the database then freezes it. Only a visit with no
 * guarded history is deleted. Deletion of guarded clinical history is deferred
 * pending counsel (LB-08); restriction is the interim engineering control, not
 * a legal conclusion.
 *
 * Idempotent: a second run restricts and deletes nothing more; the held count
 * is re-read so the outcome stays truthful.
 *
 * Scope: every statement carries the tenant and the subject's learner ids, not
 * a school (organization_id) predicate, so a visit recorded under a school the
 * learner has since left is restricted or deleted too. School authority is
 * checked before the transaction (assertGdprSubjectOrganizationAuthority over
 * the subject's current schools; assertApprovedErasureCase over the case's
 * school). Feature 83 does not decide whether one school's case may reach
 * another school's records of the same learner (it says both "A case belongs
 * to one tenant (and school leaf where applicable)" and "an erasure plan to
 * cover ... the whole inventory"), and ADR-006 does not address rights cases,
 * so this behaviour is kept and the question is recorded in
 * docs/evidence/gdpr-clinical-erasure-verification-20261128.md (Follow-up).
 */
export async function eraseClinicalRecords(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentIds: string[],
  now: Date,
): Promise<{
  medicalRecordsErased: number;
  clinicVisitsErased: number;
  clinicVisitsRestricted: number;
  immunizationRecordsErased: number;
}> {
  const where = { student_id: { in: studentIds }, tenant_id: tenantId };
  // Restrict first, so the delete below can only reach unguarded visits.
  await tx.$executeRaw`
    UPDATE public.clinic_visits AS cv
       SET restricted_at = ${now}, restriction_reason = ${CLINICAL_RESTRICTION_REASON}
     WHERE cv.tenant_id = ${tenantId}::uuid
       AND cv.student_id = ANY(${studentIds}::uuid[])
       AND cv.restricted_at IS NULL
       AND (EXISTS (SELECT 1 FROM public.clinic_visit_intents AS i
                     WHERE i.tenant_id = cv.tenant_id AND i.visit_id = cv.id)
         OR EXISTS (SELECT 1 FROM public.clinic_visit_versions AS v
                     WHERE v.tenant_id = cv.tenant_id AND v.visit_id = cv.id))`;
  const [medical, clinic, immunization] = await Promise.all([
    tx.student_medical_records.deleteMany({ where }),
    tx.clinic_visits.deleteMany({ where: { ...where, restricted_at: null } }),
    tx.immunization_records.deleteMany({ where }),
  ]);
  const restricted = await tx.clinic_visits.count({
    where: { ...where, restricted_at: { not: null } },
  });
  return {
    medicalRecordsErased: medical.count,
    clinicVisitsErased: clinic.count,
    clinicVisitsRestricted: restricted,
    immunizationRecordsErased: immunization.count,
  };
}
