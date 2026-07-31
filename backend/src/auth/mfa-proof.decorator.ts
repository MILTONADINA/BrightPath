import { SetMetadata } from '@nestjs/common';

export const MFA_PROOF_MODE_KEY = 'mfaProofMode';

export type MfaProofMode = 'first-enrollment' | 'required';

/** Allow bootstrap enrollment, but require current proof before factor rotation. */
export const FirstMfaEnrollment = () =>
  SetMetadata(MFA_PROOF_MODE_KEY, 'first-enrollment' satisfies MfaProofMode);

/** Require current session-bound MFA proof even when tenant MFA is optional. */
export const RequireMfaProof = () =>
  SetMetadata(MFA_PROOF_MODE_KEY, 'required' satisfies MfaProofMode);
