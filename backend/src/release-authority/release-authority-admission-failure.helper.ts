import { Logger } from '@nestjs/common';

const logger = new Logger('ReleaseAuthorityAdmission');

/**
 * Closed token for an admission failure that became UNAVAILABLE: a Prisma
 * error code (`P` and four digits) or the error's class name, never its
 * message, which can carry digests, identifiers or SQL.
 */
export function admissionFailureToken(error: unknown): string {
  const code =
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
      ? error.code
      : '';
  if (/^P[0-9]{4}$/.test(code)) return code;
  const name = error instanceof Error ? error.constructor.name : typeof error;
  return /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name) ? name : 'OTHER';
}

/** INV-SEC-263: an UNAVAILABLE admission leaves its cause on the server log. */
export function logAdmissionUnavailable(error: unknown): void {
  logger.warn(
    `release_authority_admission_unavailable error=${admissionFailureToken(error)}`,
  );
}
