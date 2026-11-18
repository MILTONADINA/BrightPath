/**
 * US-07.7 / FR-007 (BP-HEALTH-REFERRAL-001): issue or update a minimum-data
 * clinical referral through the NestJS backend only.
 *
 * Contract:
 * - POST /clinical/referrals (IssueClinicalReferralDto)
 * - PATCH /clinical/referrals/{id} (UpdateClinicalReferralDto: no learner_id,
 *   plus base_version_no; appends the next version)
 * Dispatch outcome and clinician follow-up are separate fields. There is no
 * "received" value: the platform cannot prove the external clinician got it.
 */
import { useMutation } from '@tanstack/react-query';
import {
  patchClinicalIntent,
  postClinicalIntent,
} from '@/pages/clinical/emergency/clinicalActionShared';

export interface ReferralContent {
  intent_id: string;
  recipient_ref: string;
  purpose_code: string;
  minimum_summary: string;
}

export interface IssueReferralInput extends ReferralContent {
  learner_id: string;
}

export interface UpdateReferralInput extends ReferralContent {
  referral_id: string;
  base_version_no: number;
}

export type ReferralDispatchState =
  | 'pending'
  | 'sent'
  | 'refused'
  | 'outcome_unknown'
  | (string & {});
export type ReferralFollowUpState = 'open' | 'closed' | (string & {});

export interface ReferralResult {
  id: string;
  version_no: number;
  dispatch_state: ReferralDispatchState;
  follow_up_state: ReferralFollowUpState;
  replayed: boolean;
}

export const REFERRALS_PATH = '/clinical/referrals';
export const REFERRAL_LIMITS = {
  recipient_ref: 64,
  purpose_code: 32,
  minimum_summary: 500,
} as const;

/**
 * Working label for a typed "dispatch unconfirmed" conflict (API table: 409
 * dispatch unconfirmed). Until feature 53 registers it the backend answers a
 * generic CONFLICT, which the screen also treats as non-repeatable.
 */
export const REFERRAL_DISPATCH_UNCONFIRMED_CODES: readonly string[] = [
  'DISPATCH_UNCONFIRMED',
];

/** True when the dispatch outcome is not known: further changes are refused until reconciled. */
export function isDispatchUnreconciled(state: ReferralDispatchState): boolean {
  return state === 'outcome_unknown';
}

function content(input: ReferralContent) {
  return {
    intent_id: input.intent_id,
    recipient_ref: input.recipient_ref.trim(),
    purpose_code: input.purpose_code.trim(),
    minimum_summary: input.minimum_summary.trim(),
  };
}

export async function issueReferral(input: IssueReferralInput): Promise<ReferralResult> {
  return postClinicalIntent<ReferralResult>(REFERRALS_PATH, {
    learner_id: input.learner_id,
    ...content(input),
  });
}

export async function updateReferral(input: UpdateReferralInput): Promise<ReferralResult> {
  return patchClinicalIntent<ReferralResult>(
    `${REFERRALS_PATH}/${encodeURIComponent(input.referral_id)}`,
    { ...content(input), base_version_no: input.base_version_no },
  );
}

export function useIssueReferral() {
  return useMutation({
    mutationKey: ['clinical', 'referral', 'issue'],
    mutationFn: issueReferral,
    retry: false,
  });
}

export function useUpdateReferral() {
  return useMutation({
    mutationKey: ['clinical', 'referral', 'update'],
    mutationFn: updateReferral,
    retry: false,
  });
}
