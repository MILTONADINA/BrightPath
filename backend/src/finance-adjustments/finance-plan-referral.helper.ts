import type {
  finance_plan_referral_revocations,
  finance_plan_referrals,
} from '@prisma/client';
import {
  FinanceAdjustmentsReferralDisclosureDto,
  FinanceAdjustmentsReferralResponseDto,
  type ReferralPurpose,
} from './dto/finance-adjustments-referral.dto';

/**
 * FR-026: the ONLY fields a referral recipient may read. Adding a name here is
 * a reviewed disclosure change: the projection below picks exactly these keys,
 * so no payer, family, installment, balance or plan-term field can reach the
 * recipient by way of a wider row or a spread.
 */
export const REFERRAL_DISCLOSURE_FIELDS = [
  'referral_id',
  'purpose',
  'student_id',
  'created_at',
] as const;

type ReferralRow = finance_plan_referrals & {
  revocations: Pick<finance_plan_referral_revocations, 'created_at'>[];
};

/** The recipient's view: the allowlist and nothing else. */
export function projectReferralDisclosure(
  referral: finance_plan_referrals,
  studentId: string,
): FinanceAdjustmentsReferralDisclosureDto {
  return {
    referral_id: referral.id,
    purpose: referral.purpose as ReferralPurpose,
    student_id: studentId,
    created_at: referral.created_at.toISOString(),
  };
}

/** The authorising staff's view of one referral record. */
export function referralResponse(
  referral: ReferralRow,
  replayed: boolean,
): FinanceAdjustmentsReferralResponseDto {
  return {
    id: referral.id,
    agreement_id: referral.agreement_id,
    purpose: referral.purpose as ReferralPurpose,
    recipient_id: referral.recipient_id,
    authority_capability: referral.authority_capability,
    authorised_by: referral.authorised_by,
    created_at: referral.created_at.toISOString(),
    revoked_at: referral.revocations[0]?.created_at.toISOString() ?? null,
    replayed,
  };
}
