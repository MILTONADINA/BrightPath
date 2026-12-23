import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * PPS-2/PPS-3 refusals (403 and 409). Raised inside the signing transaction
 * before any write, so they are proven no-effect outcomes that release the
 * Idempotency-Key reservation.
 */
export class PolicySignerRefusalException extends DomainException {
  readonly provenNoEffect = true as const;
}

/** The second person rule: the recorded drafter never signs (PPS-2, PPS-3). */
export function assertSecondPerson(
  draft: { drafted_by: string | null },
  signerId: string,
): void {
  if (!draft.drafted_by) {
    throw new PolicySignerRefusalException(
      ErrorCode.ACADEMIC_POLICY_DRAFTER_UNRECORDED,
      'This draft has no recorded drafter; draft the policy again before signing',
    );
  }
  if (draft.drafted_by === signerId) {
    throw new PolicySignerRefusalException(
      ErrorCode.ACADEMIC_POLICY_SELF_SIGN_FORBIDDEN,
      'The person who drafted a policy cannot sign it; another holder of the policy capability must sign',
    );
  }
}
