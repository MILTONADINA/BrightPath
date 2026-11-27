import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';
import {
  AlumniEventThanksComposeResponseDto,
  AlumniEventThanksDispatchResponseDto,
} from './alumni-event-thanks.helper';

/** Swagger argument objects of the controller routes, kept out of the capped file. */

export const COMPOSE_OPERATION: ApiOperationOptions = {
  summary:
    'Compose minimum approved thank-you content for a server-derived eligible recipient (alumni.event.thanks.author)',
};

export const COMPOSE_RESPONSE: ApiResponseOptions = {
  status: 201,
  type: AlumniEventThanksComposeResponseDto,
};

export const DISPATCH_OPERATION: ApiOperationOptions = {
  summary:
    'Dispatch a composed thank-you as a separate dispatcher; every authority and consent is re-checked (alumni.event.thanks.dispatch)',
};

export const DISPATCH_RESPONSE: ApiResponseOptions = {
  status: 200,
  type: AlumniEventThanksDispatchResponseDto,
};

export const FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'ALUMNI.CAPABILITY.MISSING or ALUMNI.EVENT.SEPARATION_REQUIRED',
};

export const NOT_FOUND: ApiResponseNoStatusOptions = {
  description:
    'RELEASE.OPERATION.DISABLED, or the event/thank-you is out of scope',
};

export const CONFLICT: ApiResponseNoStatusOptions = {
  description: 'ALUMNI.VERSION.STALE (stale dispatch) or ALUMNI.INTENT.REUSED',
};

export const UNPROCESSABLE: ApiResponseNoStatusOptions = {
  description:
    'ALUMNI.CONSENT.MISSING, ALUMNI.FIELD.NOT_PERMITTED (content not approved) or ALUMNI.PROVIDER.UNADMITTED',
};
