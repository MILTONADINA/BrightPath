import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * INV-SEC-275: the native-app MFA routes (`auth/mfa/*`) admit only the Bearer
 * channel. A portal session is refused with the same 403 code the global
 * credential-channel guard answers (AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED);
 * this in-handler copy is defence in depth for the challenge elevation.
 */
export const nativeMfaChannelRefused = () =>
  new DomainException(
    ErrorCode.AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED,
    'This operation does not admit the presented credential channel',
    { retryable: false },
  );
