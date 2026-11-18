import { Prisma } from '@prisma/client';
import type { LmsAssignmentModelExtensionDto } from './dto/lms-assignment-model.dto';
import type {
  LmsFilePolicyInput,
  LmsPolicyInput,
} from './lms-assignment-policy.helper';

type PolicyRow = Prisma.lms_assignment_policy_versionsGetPayload<object>;

const CHANGEABLE = [
  'max_score',
  'due_local',
  'text_max_chars',
  'attempts_allowed',
  'accommodation_rule_ref',
  'extension_rule_ref',
  'lateness_rule_ref',
  'correction_rule_ref',
  'appeal_rule_ref',
] as const;

/** The fields a superseding version may change. Format and unit are fixed at publication. */
export function changedFields(dto: LmsAssignmentModelExtensionDto): string[] {
  return CHANGEABLE.filter((field) => dto[field] !== undefined);
}

/** The current immutable version as a policy input, overlaid with the requested changes. */
export function mergeExtensionInput(
  current: PolicyRow,
  dto: LmsAssignmentModelExtensionDto,
): LmsPolicyInput {
  const merged: LmsPolicyInput = {
    max_score: current.max_score.toString(),
    score_unit: current.score_unit,
    score_precision: current.score_precision,
    due_local: current.due_local.toISOString().slice(0, 16),
    submission_format: current.submission_format,
    attempts_allowed: current.attempts_allowed,
    accommodation_rule_ref: current.accommodation_rule_ref,
    extension_rule_ref: current.extension_rule_ref,
    lateness_rule_ref: current.lateness_rule_ref,
    correction_rule_ref: current.correction_rule_ref,
    appeal_rule_ref: current.appeal_rule_ref,
  };
  if (current.text_max_chars !== null) {
    merged.text_max_chars = current.text_max_chars;
  }
  if (current.component_ref) merged.component_ref = current.component_ref;
  if (current.component_weight) {
    merged.component_weight = current.component_weight.toString();
  }
  if (current.file_policy) {
    merged.file_policy = current.file_policy as LmsFilePolicyInput;
  }
  for (const field of CHANGEABLE) {
    const value = dto[field];
    if (value !== undefined) Object.assign(merged, { [field]: value });
  }
  return merged;
}
