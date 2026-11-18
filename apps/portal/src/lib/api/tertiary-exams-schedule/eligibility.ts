/**
 * Eligibility policy, restrictions and appeals (US-87.8).
 *
 * The policy only references explicit decision kinds. There is deliberately
 * no field for a numeric attendance threshold or a debt bar: neither can be
 * expressed through this client, and the backend refuses both.
 */
import { asArray, getJson, postIntent } from './http';
import {
  RESTRICTION_SCOPE,
  type EligibilityOutcome,
  type EligibilityRuleRef,
  type ExamRegistrationRow,
} from './types';

const BASE = '/university/exams';

export async function listExamRegistrations(
  examPeriodId: string,
): Promise<ExamRegistrationRow[]> {
  return asArray<ExamRegistrationRow>(
    await getJson<unknown>(`${BASE}/registrations`, { examPeriodId }),
  );
}

export function evaluateEligibility(
  registrationId: string,
): Promise<EligibilityOutcome> {
  return getJson<EligibilityOutcome>(
    `${BASE}/registrations/${encodeURIComponent(registrationId)}/eligibility`,
  );
}

export function recordEligibilityPolicy(
  input: {
    expected_version: number;
    rule_refs: EligibilityRuleRef[];
    notice_text: string;
  },
  intentId: string,
) {
  return postIntent(`${BASE}/eligibility-policies`, intentId, { ...input });
}

export function recordRestriction(
  registrationId: string,
  input: { notice_text: string; approval_ref: string },
  intentId: string,
) {
  return postIntent(
    `${BASE}/registrations/${encodeURIComponent(registrationId)}/restrictions`,
    intentId,
    { ...input, scope: RESTRICTION_SCOPE },
  );
}

export function appealRestriction(
  restrictionId: string,
  appealReason: string,
  intentId: string,
) {
  return postIntent(
    `${BASE}/restrictions/${encodeURIComponent(restrictionId)}/appeals`,
    intentId,
    { appeal_reason: appealReason },
  );
}

export function ruleRefLabel(ref: string): string {
  switch (ref) {
    case 'attendance_decision':
      return 'Recorded attendance decision';
    case 'prerequisite_decision':
      return 'Prerequisite decision';
    case 'attempt_decision':
      return 'Attempt decision';
    case 'accommodation_decision':
      return 'Accommodation decision';
    case 'administrative_decision':
      return 'Administrative decision';
    default:
      return ref;
  }
}

export function restrictionStatusLabel(status: string): string {
  switch (status) {
    case 'in_effect':
      return 'In effect';
    case 'under_appeal':
      return 'Under appeal';
    default:
      return status.replace(/_/g, ' ');
  }
}
