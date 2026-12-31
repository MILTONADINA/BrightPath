import {
  ConflictException,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import { CAPSTONE_AUTHORITIES } from '../research-capstone.helper';

export const POLICY_FAMILIES = [
  'decision_vocabularies',
  'examiner_rules',
  'supervision_rules',
  'capstone_rules',
] as const;
export type PolicyFamily = (typeof POLICY_FAMILIES)[number];

export function policyRefusal(code: string, message: string): never {
  Logger.warn(code, 'ResearchPolicyRefusal');
  if (
    code === 'RESEARCH.POLICY.VERSION_CONFLICT' ||
    code === 'RESEARCH.POLICY.DRAFT_REQUIRED'
  )
    throw new ConflictException({ code, message });
  throw new UnprocessableEntityException({ code, message });
}

export function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 4000)
    return policyRefusal(
      'RESEARCH.POLICY.INVALID',
      'A bounded nonempty value is required',
    );
  return value;
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    return policyRefusal(
      'RESEARCH.POLICY.INVALID',
      'Policy values must be an object',
    );
  return Object.fromEntries(Object.entries(value));
}

function list(value: unknown, allowEmpty = false): string[] {
  if (
    !Array.isArray(value) ||
    value.length > 100 ||
    (!allowEmpty && !value.length)
  )
    return policyRefusal(
      'RESEARCH.POLICY.INVALID',
      'Explicit bounded values are required',
    );
  const result = value.map((item: unknown) => text(item));
  if (new Set(result).size !== result.length)
    return policyRefusal(
      'RESEARCH.POLICY.INVALID',
      'Duplicate values are not allowed',
    );
  return result;
}

function flag(value: unknown): boolean {
  if (typeof value !== 'boolean')
    return policyRefusal(
      'RESEARCH.POLICY.INVALID',
      'An explicit boolean is required',
    );
  return value;
}

function integer(value: unknown, minimum: number): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < minimum ||
    value > 2147483647
  )
    return policyRefusal(
      'RESEARCH.POLICY.INVALID',
      'An explicit integer in range is required',
    );
  return value;
}

/** No policy values are invented. Additional composition/continuity clauses retain provenance. */
export function policyValues(family: PolicyFamily, input: unknown) {
  const v = object(input);
  switch (family) {
    case 'decision_vocabularies':
      return { family, labels: list(v.labels) };
    case 'examiner_rules':
      return {
        family,
        external_examiner_required: flag(v.external_examiner_required),
        viva_required: flag(v.viva_required),
      };
    case 'supervision_rules':
      return {
        family,
        qualifications: list(v.qualifications),
        capacity: integer(v.capacity, 0),
        co_supervisor_allowed: flag(v.co_supervisor_allowed),
        requires_proposal_review: flag(v.requires_proposal_review),
        composition: text(v.composition),
        conflict: text(v.conflict),
        continuity: text(v.continuity),
        appeal: text(v.appeal),
      };
    case 'capstone_rules': {
      if (v.classification === 'non_capstone')
        return {
          family,
          classification: 'non_capstone' as const,
          rationale: text(v.rationale),
        };
      if (v.classification !== 'capstone')
        return policyRefusal(
          'RESEARCH.POLICY.INVALID',
          'Explicit capstone classification is required',
        );
      const authorities = list(v.required_authorities, true);
      if (
        authorities.some(
          (item) => !CAPSTONE_AUTHORITIES.some((known) => known === item),
        )
      )
        return policyRefusal(
          'RESEARCH.POLICY.INVALID',
          'Unknown authority; unknown never means clear',
        );
      if (
        !['external', 'internal', 'none'].includes(text(v.examiner_requirement))
      )
        return policyRefusal(
          'RESEARCH.POLICY.INVALID',
          'An explicit examiner requirement is required',
        );
      return {
        family,
        classification: 'capstone' as const,
        duration_days: integer(v.duration_days, 1),
        examiner_requirement: text(v.examiner_requirement),
        required_authorities: authorities,
        award_includes_assessment: flag(v.award_includes_assessment),
      };
    }
    default:
      return policyRefusal('RESEARCH.POLICY.INVALID', 'Unknown policy family');
  }
}

export type PolicyValues = ReturnType<typeof policyValues>;
