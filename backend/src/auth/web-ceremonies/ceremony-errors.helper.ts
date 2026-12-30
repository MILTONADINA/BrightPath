import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { LINK_INVALID_MESSAGE } from './ceremony-catalogue';

/**
 * Feature 42 ceremony error contract (API Requirements "Error contract").
 * Every message is generic: none names an account, factor, provider or the
 * reason a binding failed. The codes are registered in
 * backend/src/common/errors/error-codes.ts (see p5-stage wiring.md); statuses
 * come from ERROR_STATUS_MAP.
 */

/** O-53-4 / DC-5: the single registered disabled-operation response (404). */
export const ceremonyDisabled = () =>
  new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not available.',
  );

/** 400: unknown, expired, used, exhausted or wrong-purpose link. */
export const ceremonyLinkInvalid = () =>
  new DomainException(
    ErrorCode.AUTH_CEREMONY_LINK_INVALID,
    LINK_INVALID_MESSAGE,
  );

/** 401: substituted state/verifier/redirect, concurrent or expired attempt. */
export const ceremonyAttemptInvalid = () =>
  new DomainException(
    ErrorCode.AUTH_CEREMONY_ATTEMPT_INVALID,
    'Sign-in could not be completed. Start again.',
  );

/** 403: FR-006 session creation refused (fixation, mode confusion, origin). */
export const sessionCreationDenied = () =>
  new DomainException(
    ErrorCode.AUTH_SESSION_CREATION_DENIED,
    'Sign-in could not be completed. Start again.',
  );

/** 401: wrong TOTP code, replayed time step or unverifiable proof. */
export const mfaVerificationFailed = () =>
  new DomainException(
    ErrorCode.AUTH_MFA_VERIFICATION_FAILED,
    'The code could not be verified.',
  );

/** 429: 3 failures per 900 s per principal and purpose. No lockout. */
export const mfaBudgetExhausted = () =>
  new DomainException(
    ErrorCode.AUTH_MFA_BUDGET_EXHAUSTED,
    'Too many attempts. Try again later.',
  );

/** 403: enrolment completed from another browser, subject, tenant or session. */
export const mfaBindingMismatch = () =>
  new DomainException(
    ErrorCode.AUTH_MFA_BINDING_MISMATCH,
    'This setup step belongs to another sign-in. Start again.',
  );

/** 409: the referenced factor is not awaiting verification. */
export const mfaFactorNotPending = () =>
  new DomainException(
    ErrorCode.AUTH_MFA_FACTOR_NOT_PENDING,
    'This setup step is no longer pending. Start again.',
  );

/** 409: two factors are already active; use replacement instead. */
export const mfaFactorLimit = () =>
  new DomainException(
    ErrorCode.AUTH_MFA_FACTOR_LIMIT,
    'Two authenticators are already set up. Replace one instead.',
  );

/** 403: a fresh purpose-bound elevation is required (FR-009 / FR-010). */
export const elevationRequired = () =>
  new DomainException(
    ErrorCode.AUTH_ELEVATION_REQUIRED,
    'Confirm your password and authenticator code to continue.',
  );

/** 400: new password fails the platform password policy (12+ characters). */
export const passwordPolicyRejected = () =>
  new DomainException(
    ErrorCode.AUTH_PASSWORD_POLICY_REJECTED,
    'Choose a password of at least 12 characters with upper and lower case letters, a number and a symbol.',
  );

/** 503: ceremony storage or the provider adapter is unavailable. */
export const ceremonyUnavailable = () =>
  new DomainException(
    ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
    'Sign-in is temporarily unavailable.',
  );
