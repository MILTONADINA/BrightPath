import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
} from '@nestjs/swagger';

/** Swagger decorator arguments of MfaCeremonyController. */
export const ENROL_OPERATION: ApiOperationOptions = {
  summary: 'Start provider-owned TOTP enrolment',
};
export const ENROL_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'AUTH.CEREMONY.CONFLICT concurrent setup',
};
export const ENROL_FALLBACK_DENIED: ApiResponseNoStatusOptions = {
  description: 'AUTH.MFA.FALLBACK_DENIED',
};
export const FACTORS_OPERATION: ApiOperationOptions = {
  summary: "List the caller's provider factors (ids, names, verified flag)",
};
export const CHALLENGE_OPERATION: ApiOperationOptions = {
  summary: 'Verify a TOTP code through the provider; elevates this session',
};
export const CHALLENGE_SESSION_EXPIRED: ApiResponseNoStatusOptions = {
  description: 'AUTH.SESSION.EXPIRED stale or revoked session',
};
export const REPLACE_OPERATION: ApiOperationOptions = {
  summary: 'Replace a factor with a verified one; ends sessions',
};
export const STALE_REAUTH: ApiResponseNoStatusOptions = {
  description: 'Stale reauthentication proof',
};
export const REMOVE_OPERATION: ApiOperationOptions = {
  summary: 'Remove a factor (never the last one); ends sessions',
};
export const REMOVE_LAST_FACTOR: ApiResponseNoStatusOptions = {
  description: 'AUTH.MFA.LAST_FACTOR',
};
export const PORTAL_CHANNEL_REFUSED: ApiResponseNoStatusOptions = {
  description:
    'AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED: a portal session cookie is refused on every native MFA route; use the web-session MFA ceremony.',
};
