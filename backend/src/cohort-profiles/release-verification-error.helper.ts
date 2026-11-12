import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ReleaseVerificationCode } from '../common/release-manifest-verifier';

const CODE_MAP: Record<ReleaseVerificationCode, ErrorCode> = {
  MANIFEST_INVALID: ErrorCode.RELEASE_MANIFEST_INVALID,
  KEY_UNKNOWN: ErrorCode.RELEASE_KEY_UNKNOWN,
  KEY_REVOKED: ErrorCode.RELEASE_KEY_REVOKED,
  KEY_EXPIRED: ErrorCode.RELEASE_KEY_EXPIRED,
  SIGNATURE_INVALID: ErrorCode.RELEASE_SIGNATURE_INVALID,
  QUORUM_INSUFFICIENT: ErrorCode.RELEASE_QUORUM_INSUFFICIENT,
  ENV_MISMATCH: ErrorCode.RELEASE_ENV_MISMATCH,
  WINDOW_INVALID: ErrorCode.RELEASE_WINDOW_INVALID,
  SEQUENCE_REPLAY: ErrorCode.RELEASE_SEQUENCE_REPLAY,
  ROLLBACK_UNAUTHORIZED: ErrorCode.RELEASE_ROLLBACK_UNAUTHORIZED,
  PROVENANCE_BROKEN: ErrorCode.RELEASE_PROVENANCE_BROKEN,
};

export function releaseErrorCode(code: ReleaseVerificationCode): ErrorCode {
  return CODE_MAP[code];
}

/** Refusal body carries the reason code only: no key id, bytes or payload. */
export function releaseRefusal(code: ReleaseVerificationCode): DomainException {
  return new DomainException(
    releaseErrorCode(code),
    'Release verification failed; the predecessor remains in force.',
  );
}
