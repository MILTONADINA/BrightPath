import { BadRequestException } from '@nestjs/common';

/** Producer contract of the policy lifecycle. No release admission is supplied here. */
export interface ProgressionPolicyActor {
  tenantId: string;
  organizationId: string;
  actorId: string;
}

/** Opaque school records, never personal payloads or outside verification claims. */
export interface ProgressionPolicyRecord {
  reason_ref: string;
  evidence_ref: string;
  provenance_ref: string;
}

export function validatePolicyRecord(input: ProgressionPolicyRecord): string {
  const record = {
    reason_ref: input.reason_ref,
    evidence_ref: input.evidence_ref,
    provenance_ref: input.provenance_ref,
  };
  if (
    !Object.values(record).every(
      (value) =>
        typeof value === 'string' &&
        value.trim().length > 0 &&
        value.length <= 200,
    ) ||
    JSON.stringify(record).length > 500
  ) {
    throw new BadRequestException(
      'School decision record references are required.',
    );
  }
  return JSON.stringify(record);
}

export interface ProgressionPolicyDraft extends ProgressionPolicyRecord {
  intent_id: string;
  effective_from: string;
  effective_to: string | null;
  rule_ref: string;
  required_evidence: string[];
  notice_ref: string;
  appeal_ref: string;
}

export interface ProgressionPolicyApproval extends ProgressionPolicyRecord {
  intent_id: string;
  draft_id: string;
  base_version_id: string | null;
}

/** The school-named approver family that approves a policy version. */
export const POLICY_APPROVER_FAMILY = 'progression.policy';
export const POLICY_APPROVE = 'progression.policy.approve';
export const POLICY_NAME_APPROVER = 'progression.policy.approver.issue';

export function validatePolicyDraft(input: ProgressionPolicyDraft): void {
  validatePolicyRecord(input);
  const date = (value: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
  const reference = (value: string) =>
    typeof value === 'string' && value.trim().length > 0 && value.length <= 200;
  if (
    !date(input.effective_from) ||
    (input.effective_to !== null &&
      (!date(input.effective_to) ||
        input.effective_to <= input.effective_from)) ||
    !reference(input.rule_ref) ||
    !reference(input.notice_ref) ||
    !reference(input.appeal_ref) ||
    !Array.isArray(input.required_evidence) ||
    input.required_evidence.length > 100 ||
    !input.required_evidence.every(reference) ||
    new Set(input.required_evidence).size !== input.required_evidence.length
  ) {
    throw new BadRequestException(
      'School policy facts are required and must be valid.',
    );
  }
}
