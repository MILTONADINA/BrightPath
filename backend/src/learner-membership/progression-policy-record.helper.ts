import type { ProgressionPolicyRecord } from './progression-policy-contract';

/** School record references only: no reason payload or inferred verification result. */
export function policyRecordFacts(
  input: ProgressionPolicyRecord,
  effectiveFrom: string,
  effectiveTo: string | null,
) {
  return {
    reason_ref: input.reason_ref,
    evidence_ref: input.evidence_ref,
    provenance_ref: input.provenance_ref,
    effective_from: effectiveFrom,
    effective_to: effectiveTo,
  };
}

export function policyVersionRecord(
  input: ProgressionPolicyRecord,
  row: { effective_from: Date; effective_to: Date | null },
) {
  return policyRecordFacts(
    input,
    row.effective_from.toISOString().slice(0, 10),
    row.effective_to?.toISOString().slice(0, 10) ?? null,
  );
}
