/**
 * Withdraw-learner client (feature 14, US-14.5 / FR-010: BP-PROGRESSION-WITHDRAW-001).
 *
 * Types mirror backend/src/enrollments/dto/withdraw-enrollment.dto.ts and
 * enrolment-exit-response.dto.ts. The POST carries the same UUID as the
 * `Idempotency-Key` header and the body `intent_id`, so a replay of the same
 * intent returns the same exit instead of a second one. Only the single
 * per-enrolment route is used: the batch-withdraw route is not part of this
 * requirement and is deliberately absent from this client.
 */
import { envelopeCode, SHARED_ERROR_CODES } from '@/lib/domain-persistence/envelope';
import { backendApi } from './backendApi';

/** WITHDRAW_REASON_CODES: involuntary exclusion is not a withdrawal and stays disabled. */
export const WITHDRAW_REASON_CODES = ['VOLUNTARY'] as const;
export type WithdrawReasonCode = (typeof WITHDRAW_REASON_CODES)[number];

/** MEMBERSHIP_KINDS: the only operational memberships a withdrawal closes. */
export const MEMBERSHIP_KINDS = ['enrolment', 'bed', 'transport'] as const;
export type MembershipKind = (typeof MEMBERSHIP_KINDS)[number];

/** RETAINED_HISTORY_CLASSES: history a withdrawal leaves untouched. */
export const RETAINED_HISTORY_CLASSES = ['financial', 'academic', 'audit', 'obligations'] as const;
export type RetainedHistoryClass = (typeof RETAINED_HISTORY_CLASSES)[number];

export const REASON_TEXT_MAX = 500;

/** WithdrawEnrollmentDto. `effective_at` is an ISO 8601 instant with an explicit offset. */
export interface WithdrawEnrolmentRequest {
  effective_at: string;
  reason_code: WithdrawReasonCode;
  reason_text?: string;
  intent_id: string;
}

/** EnrolmentExitClosedMembershipView. */
export interface EnrolmentExitClosedMembership {
  membership_kind: string;
  membership_id: string;
  ended_at: string;
}

/** EnrolmentExitView (EnrolmentExitDto in the spec). */
export interface EnrolmentExitView {
  exit_id: string;
  enrolment_id: string;
  effective_at: string;
  reason_code: string;
  reason_text: string | null;
  closed_memberships: EnrolmentExitClosedMembership[];
  retained_history: string[];
  recorded_at: string;
}

export const ENROLMENT_EXIT_ERROR_CODES = {
  ...SHARED_ERROR_CODES,
  NOT_ACTIVE: 'ENROLMENT.EXIT.NOT_ACTIVE',
} as const;

/**
 * POST /enrollments/:id/withdraw. The body is rebuilt from the DTO fields only;
 * an empty optional reason is omitted rather than sent as an empty string.
 */
export async function withdrawEnrolment(
  enrolmentId: string,
  request: WithdrawEnrolmentRequest
): Promise<EnrolmentExitView> {
  const reasonText = request.reason_text?.trim();
  const body: WithdrawEnrolmentRequest = {
    effective_at: request.effective_at,
    reason_code: request.reason_code,
    intent_id: request.intent_id,
    ...(reasonText ? { reason_text: reasonText } : {}),
  };
  const { data } = await backendApi.post<EnrolmentExitView>(
    `/enrollments/${encodeURIComponent(enrolmentId)}/withdraw`,
    body,
    { headers: { 'Idempotency-Key': body.intent_id } }
  );
  return data;
}

/** GET /enrollments/:id/exit: the recorded exit, or null when none is recorded yet. */
export async function getEnrolmentExit(enrolmentId: string): Promise<EnrolmentExitView | null> {
  try {
    const { data } = await backendApi.get<EnrolmentExitView>(
      `/enrollments/${encodeURIComponent(enrolmentId)}/exit`
    );
    return data;
  } catch (error) {
    if (envelopeCode(error) === ENROLMENT_EXIT_ERROR_CODES.NOT_FOUND) return null;
    throw error;
  }
}
