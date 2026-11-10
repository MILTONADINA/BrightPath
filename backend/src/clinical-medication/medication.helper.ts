import { effectDigest } from '../clinical-effects/clinical-effect.contract';

export type MedicationCheck = { check_code: string; passed: boolean };

/**
 * Effect digest for one medication order version (FR-011). Binds the operation,
 * actor (the prescriber), school, intent, learner and the order references.
 */
export function orderDigest(
  binding: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    intentId: string;
  },
  learnerId: string,
  dto: {
    medication_ref: string;
    dose_instruction_ref: string;
    safety_review_ref: string;
  },
): string {
  return effectDigest('clinical-medication-order.record', binding, {
    learner_id: learnerId,
    medication_ref: dto.medication_ref,
    dose_instruction_ref: dto.dose_instruction_ref,
    safety_review_ref: dto.safety_review_ref,
  });
}

/**
 * Effect digest for one administration (FR-011). Binds the operation, actor,
 * school, intent, learner, the exact order version and the check results.
 */
export function administrationDigest(
  binding: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    intentId: string;
  },
  learnerId: string,
  orderId: string,
  orderVersionNo: number,
  checks: readonly MedicationCheck[],
): string {
  return effectDigest('clinical-medication-administration.record', binding, {
    learner_id: learnerId,
    order_id: orderId,
    order_version_no: orderVersionNo,
    checks: checks
      .map((c) => `${c.check_code}=${c.passed ? 'passed' : 'failed'}`)
      .sort()
      .join(';'),
  });
}

/** Required checks that are absent or not confirmed (passed must be exactly true). */
export function missingChecks(
  required: readonly string[],
  checks: readonly MedicationCheck[],
): string[] {
  return required.filter(
    (code) => !checks.some((c) => c.check_code === code && c.passed === true),
  );
}

/** True when any supplied check reports a failure. A failed check refuses the dose. */
export function hasFailedCheck(checks: readonly MedicationCheck[]): boolean {
  return checks.some((c) => c.passed !== true);
}
