import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * PPS-2/PPS-3 refusal codes. Raised inside the signing transaction before any
 * write, so they are proven no-effect outcomes that release the
 * Idempotency-Key reservation.
 */
export type PolicySignerRefusal =
  'ACADEMIC.POLICY.SELF_SIGN_FORBIDDEN' | 'ACADEMIC.POLICY.DRAFTER_UNRECORDED';

export class PolicySignerRefusalException extends HttpException {
  readonly provenNoEffect = true as const;

  constructor(code: PolicySignerRefusal, message: string, status: HttpStatus) {
    super({ code, message }, status);
  }
}

/** The second person rule: the recorded drafter never signs (PPS-2, PPS-3). */
export function assertSecondPerson(
  draft: { drafted_by: string | null },
  signerId: string,
): void {
  if (!draft.drafted_by) {
    throw new PolicySignerRefusalException(
      'ACADEMIC.POLICY.DRAFTER_UNRECORDED',
      'This draft has no recorded drafter; draft the policy again before signing',
      HttpStatus.CONFLICT,
    );
  }
  if (draft.drafted_by === signerId) {
    throw new PolicySignerRefusalException(
      'ACADEMIC.POLICY.SELF_SIGN_FORBIDDEN',
      'The person who drafted a policy cannot sign it; another holder of the policy capability must sign',
      HttpStatus.FORBIDDEN,
    );
  }
}
