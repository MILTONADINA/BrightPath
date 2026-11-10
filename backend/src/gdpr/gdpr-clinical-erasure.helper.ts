import { Prisma } from '@prisma/client';

/** Postgres custom setting read by clinic_visit_versions_immutable(). */
export const GDPR_ERASURE_SETTING = 'app.gdpr_erasure';

/**
 * Delete every table that holds the subject's clinical PII.
 *
 * Real child medical PII lives in `student_medical_records` (encrypted at
 * rest); `medical_records` is a dead/unused table, and erasing that one left
 * the actual clinical data untouched. Deleting the encrypted rows outright is
 * the strongest form of erasure and avoids leaving decryptable PII behind.
 *
 * `clinic_visits` (complaint / diagnosis / treatment / prescription / vitals)
 * and `immunization_records` are keyed by student_id and hold clinical PII too.
 * Erasing student_medical_records alone left both fully readable through the
 * health-profile, clinic-visits and immunizations reads — so "delete my data"
 * was incomplete. All three go in the SAME transaction as the rest of the
 * erasure.
 */
export async function eraseClinicalRecords(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentIds: string[],
): Promise<{
  medicalRecordsErased: number;
  clinicVisitsErased: number;
  immunizationRecordsErased: number;
}> {
  // clinic_visit_versions is append-only; its trigger lets the FK cascade from
  // a visit delete through only while this transaction-local setting is on
  // (set_config is_local = true: cleared at commit/rollback). This is the only
  // place that sets it, and it must run before the visit delete.
  await tx.$queryRaw`SELECT set_config(${GDPR_ERASURE_SETTING}, ${'on'}, true)`;
  const where = { student_id: { in: studentIds }, tenant_id: tenantId };
  const [medical, clinic, immunization] = await Promise.all([
    tx.student_medical_records.deleteMany({ where }),
    tx.clinic_visits.deleteMany({ where }),
    tx.immunization_records.deleteMany({ where }),
  ]);
  return {
    medicalRecordsErased: medical.count,
    clinicVisitsErased: clinic.count,
    immunizationRecordsErased: immunization.count,
  };
}
