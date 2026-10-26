import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { applyDecorators } from '@nestjs/common';
import { ApiExtension } from '@nestjs/swagger';
import {
  ApiBffErrors,
  ApiBffSessionErrors,
} from './bff-error-responses.decorator';
import { PasswordPolicy } from './password-policy';

/**
 * INV-SEC-030: the outward answers of the identity ceremonies. Each carries a
 * stable machine-readable `code` the portal switches on and a message that
 * never names an account, a token or a provider. Every refusal of a link looks
 * the same whatever the reason.
 */
export const CEREMONY_CODES = Object.freeze({
  linkInvalid: 'CEREMONY_LINK_INVALID',
  unavailable: 'CEREMONY_UNAVAILABLE',
  passwordRejected: 'PASSWORD_UPDATE_REJECTED',
  passwordIndeterminate: 'PASSWORD_UPDATE_INDETERMINATE',
  currentPasswordInvalid: 'CURRENT_PASSWORD_INVALID',
  verificationLocked: 'PASSWORD_VERIFICATION_LOCKED',
  accountExists: 'ACCOUNT_EXISTS',
  invitationUnavailable: 'INVITATION_UNAVAILABLE',
});

/**
 * The stable error codes each ceremony route can answer. They are published in
 * the OpenAPI document (`x-ceremony-error-codes`), so the portal's mapping is
 * checked against the published contract instead of against this source file.
 */
const C = CEREMONY_CODES;
export const CEREMONY_ROUTE_ERRORS = Object.freeze({
  recoveryRequest: [C.unavailable],
  credentialLink: [
    C.linkInvalid,
    C.unavailable,
    C.passwordRejected,
    C.passwordIndeterminate,
  ],
  reauth: [C.currentPasswordInvalid, C.verificationLocked, C.unavailable],
  passwordChange: [
    C.currentPasswordInvalid,
    C.verificationLocked,
    C.passwordRejected,
    C.passwordIndeterminate,
    C.unavailable,
  ],
  invitationPreview: [C.linkInvalid, C.unavailable],
  invitationAccept: [
    C.linkInvalid,
    C.accountExists,
    C.invitationUnavailable,
    C.currentPasswordInvalid,
    C.passwordRejected,
    C.unavailable,
  ],
});

const CODE_STATUS: Readonly<Record<string, number>> = Object.freeze({
  [C.linkInvalid]: 401,
  [C.unavailable]: 503,
  [C.passwordRejected]: 400,
  [C.passwordIndeterminate]: 503,
  [C.currentPasswordInvalid]: 401,
  [C.verificationLocked]: 429,
  [C.accountExists]: 409,
  [C.invitationUnavailable]: 403,
});

/**
 * Publishes the stable codes (`x-ceremony-error-codes`) and the HTTP statuses
 * they travel on. Every ceremony route can also answer 400 (body validation),
 * 403 (origin policy), 429 (throttle) and 503 (runtime disabled).
 */
export const ApiCeremonyErrors = (route: keyof typeof CEREMONY_ROUTE_ERRORS) =>
  applyDecorators(
    ApiExtension('x-ceremony-error-codes', [...CEREMONY_ROUTE_ERRORS[route]]),
    (route === 'reauth' || route === 'passwordChange'
      ? ApiBffSessionErrors
      : ApiBffErrors)(
      400,
      403,
      429,
      503,
      ...CEREMONY_ROUTE_ERRORS[route].map((code) => CODE_STATUS[code]),
    ),
  );

export const linkInvalid = () =>
  new UnauthorizedException({
    statusCode: HttpStatus.UNAUTHORIZED,
    code: CEREMONY_CODES.linkInvalid,
    message: 'This link is invalid or has expired. Request a new one.',
  });

export const ceremonyUnavailable = () =>
  new ServiceUnavailableException({
    statusCode: HttpStatus.SERVICE_UNAVAILABLE,
    code: CEREMONY_CODES.unavailable,
    message: 'This sign-in option is not available right now.',
  });

export const passwordRejected = () =>
  new BadRequestException({
    statusCode: HttpStatus.BAD_REQUEST,
    code: CEREMONY_CODES.passwordRejected,
    message: 'Password update was rejected. Choose a different password.',
  });

/** The provider's answer was lost: the password may or may not have changed. */
export const passwordIndeterminate = () =>
  new ServiceUnavailableException({
    statusCode: HttpStatus.SERVICE_UNAVAILABLE,
    code: CEREMONY_CODES.passwordIndeterminate,
    message:
      'The password change could not be confirmed. Try again, or request a new recovery link if your current password no longer works.',
  });

export const currentPasswordInvalid = () =>
  new UnauthorizedException({
    statusCode: HttpStatus.UNAUTHORIZED,
    code: CEREMONY_CODES.currentPasswordInvalid,
    message: 'The password you entered is not correct.',
  });

export const verificationLocked = () =>
  new HttpException(
    {
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
      code: CEREMONY_CODES.verificationLocked,
      message: 'Too many password attempts. Try again later.',
    },
    HttpStatus.TOO_MANY_REQUESTS,
  );

export const accountExists = () =>
  new ConflictException({
    statusCode: HttpStatus.CONFLICT,
    code: CEREMONY_CODES.accountExists,
    message:
      'An account already exists for this invitation. Sign in, then accept the invitation.',
  });

export const invitationUnavailable = (message: string) =>
  new ForbiddenException({
    statusCode: HttpStatus.FORBIDDEN,
    code: CEREMONY_CODES.invitationUnavailable,
    message,
  });

/** The local password policy runs BEFORE any link is claimed, so a weak password never burns a link. */
export function assertPasswordPolicy(password: string): void {
  const result = PasswordPolicy.validate(password);
  if (!result.valid)
    throw new BadRequestException({
      message: 'Password does not meet policy requirements',
      errors: result.errors,
    });
}
