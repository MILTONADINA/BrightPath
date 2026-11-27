import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AdmissionNumberFormat } from './tertiary-identifier.helper';
import { policyBodyValid } from './tertiary-policy-bodies.helper';
import type {
  AwardPolicyBody,
  StandingRule,
} from './tertiary-progression-rules.helper';

/**
 * Type predicates over a stored policy body. Each re-runs the same shape check
 * that publishing applies (`policyBodyValid`), so a body is only ever used as a
 * typed value after it has been checked - no type assertion is involved.
 */
export type StandingPolicyBody = StandingRule & {
  support_interval_days: number;
  appeal_window_days: number;
};

export interface AlumniInvitationPolicyBody {
  purposes: string[];
  channels: string[];
  recipients: string[];
  invitation_validity_days: number;
}

export function isAwardPolicyBody(body: unknown): body is AwardPolicyBody {
  return policyBodyValid('award', body);
}

export function isStandingPolicyBody(
  body: unknown,
): body is StandingPolicyBody {
  return policyBodyValid('standing', body);
}

export function isAdmissionNumberFormat(
  body: unknown,
): body is AdmissionNumberFormat {
  return policyBodyValid('admission_number_format', body);
}

export function isAlumniInvitationPolicyBody(
  body: unknown,
): body is AlumniInvitationPolicyBody {
  return policyBodyValid('alumni_invitation', body);
}

/** The named policy exists but its stored body is not usable. */
export function policyUnusable(policy: string): DomainException {
  return new DomainException(
    ErrorCode.TERTIARY_POLICY_INVALID,
    `The ${policy} policy is not usable`,
    { policy },
  );
}
