import { Logger, ServiceUnavailableException } from '@nestjs/common';

/** The single registered response for an unadmitted operation (today's form). */
export function releaseAuthorityUnavailable(): ServiceUnavailableException {
  return new ServiceUnavailableException({
    statusCode: 503,
    error: 'Service Unavailable',
    code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    message:
      'This BrightPath release is not authorized to serve product traffic.',
  });
}

/**
 * ADR-007 section 7 (AC-006, no oracle): every 503 a caller can receive from
 * BFF sign-in, refresh and logout is the ONE registered refusal of
 * `releaseAuthorityUnavailable()`, byte for byte. The cause is written to the
 * server log only, as one stable token per cause: no key material, no account
 * id, no email, no provider text.
 */
export type PreprincipalUnavailableCause =
  | 'release_authority_unavailable'
  | 'credential_channel_refused'
  | 'subject_reference_key_missing'
  | 'identity_provider_unavailable'
  | 'identity_lookup_unavailable'
  | 'session_store_unavailable'
  | 'session_schema_pending'
  | 'sign_in_unclassified_failure'
  | 'refresh_unclassified_failure'
  | 'logout_unclassified_failure'
  | 'identity_provider_probe_succeeded'
  | 'pool_saturated'
  | 'dependency_unavailable';

const logger = new Logger('PreprincipalUnavailable');
/** Refusals this helper already logged, so a net filter never logs twice. */
const issued = new WeakSet<object>();

/** Only a code-shaped value is ever logged beside a cause. */
const SAFE_CODE = /^[A-Z][A-Z0-9_.]{0,63}$/;

/**
 * The one registered refusal, with its cause token on the server log.
 * `code` is the stable machine code of a dependency refusal, when it has one.
 */
export function preprincipalUnavailable(
  cause: PreprincipalUnavailableCause,
  code?: string,
): ServiceUnavailableException {
  const suffix =
    code !== undefined && SAFE_CODE.test(code) ? ` code=${code}` : '';
  logger.warn(`preprincipal_unavailable cause=${cause}${suffix}`);
  const refusal = releaseAuthorityUnavailable();
  issued.add(refusal);
  return refusal;
}

/** True for a refusal `preprincipalUnavailable` already logged. */
export function isLoggedPreprincipalRefusal(error: unknown): boolean {
  return typeof error === 'object' && error !== null && issued.has(error);
}
