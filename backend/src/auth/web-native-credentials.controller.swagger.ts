import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  type ApiOperationOptions,
  type ApiResponseNoStatusOptions,
  ApiServiceUnavailableResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

/** Swagger decorator arguments of WebNativeCredentialsController. */
export const IDEMPOTENCY_HEADER = ApiHeader({
  name: 'Idempotency-Key',
  required: true,
  description:
    'Required. A replay after success returns the first outcome; reuse with a different body answers 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.',
});
export const CLASS_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'No live portal session (generic).',
};
export const CLASS_FORBIDDEN: ApiResponseNoStatusOptions = {
  description:
    'Browser proof denied (Origin, Fetch Metadata, CSRF, Bearer mixing) or AUTH.SESSION.SCOPE_REQUIRED.',
};
export const CLASS_TOO_MANY_REQUESTS: ApiResponseNoStatusOptions = {
  description: 'Rate limit exceeded.',
};
export const CLASS_SERVICE_UNAVAILABLE: ApiResponseNoStatusOptions = {
  description:
    'AUTH.SESSION.REVOCATION_UNAVAILABLE or session storage unavailable.',
};
export const LIST_OPERATION: ApiOperationOptions = {
  summary:
    'List my sessions as privacy-safe facts with opaque revoke references (<= 100 per page)',
};
export const LIST_BAD_REQUEST: ApiResponseNoStatusOptions = {
  description:
    'Malformed query, invalid cursor, or AUTH.SESSION.LIST_REASON_REQUIRED.',
};
export const LIST_NOT_FOUND: ApiResponseNoStatusOptions = {
  description:
    'RELEASE.OPERATION.DISABLED, or AUTH.SESSION.REF_NOT_FOUND for another principal.',
};
export const REVOKE_ALL_OPERATION: ApiOperationOptions = {
  summary:
    'Revoke all my sessions (increments the principal epoch, clears the cookie)',
};
export const REVOKE_ALL_BAD_REQUEST: ApiResponseNoStatusOptions = {
  description: 'Malformed body or AUTH.SESSION.INTENT_REQUIRED.',
};
export const REVOKE_ONE_OPERATION: ApiOperationOptions = {
  summary: 'Revoke one of my sessions by its opaque reference (terminal)',
};
export const REVOKE_ONE_BAD_REQUEST: ApiResponseNoStatusOptions = {
  description: 'Malformed reference/body or AUTH.SESSION.INTENT_REQUIRED.',
};
export const REVOKE_ONE_NOT_FOUND: ApiResponseNoStatusOptions = {
  description:
    'RELEASE.OPERATION.DISABLED, or AUTH.SESSION.REF_NOT_FOUND (not in my scope).',
};
export const IDEMPOTENCY_CONFLICT: ApiResponseNoStatusOptions = {
  description:
    'Idempotency key in progress, indeterminate, or reused with a different request.',
};

/** Error responses every session route can answer (class level). */
export const CLASS_ERRORS = applyDecorators(
  ApiUnauthorizedResponse(CLASS_UNAUTHORIZED),
  ApiForbiddenResponse(CLASS_FORBIDDEN),
  ApiTooManyRequestsResponse(CLASS_TOO_MANY_REQUESTS),
  ApiServiceUnavailableResponse(CLASS_SERVICE_UNAVAILABLE),
);
export const LIST_ERRORS = applyDecorators(
  ApiBadRequestResponse(LIST_BAD_REQUEST),
  ApiNotFoundResponse(LIST_NOT_FOUND),
);
export const REVOKE_ALL_ERRORS = applyDecorators(
  ApiBadRequestResponse(REVOKE_ALL_BAD_REQUEST),
  ApiConflictResponse(IDEMPOTENCY_CONFLICT),
);
export const REVOKE_ONE_ERRORS = applyDecorators(
  ApiBadRequestResponse(REVOKE_ONE_BAD_REQUEST),
  ApiNotFoundResponse(REVOKE_ONE_NOT_FOUND),
  ApiConflictResponse(IDEMPOTENCY_CONFLICT),
);
