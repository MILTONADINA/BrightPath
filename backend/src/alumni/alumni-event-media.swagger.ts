import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';
import { AlumniEventOpsMediaVersionResponseDto } from './alumni-event-media.helper';

/** Swagger argument objects of the controller routes, kept out of the capped file. */

export const DRAFT_OPERATION: ApiOperationOptions = {
  summary: 'Draft an exact event media version (alumni.event.media.publish)',
};

export const DRAFT_RESPONSE: ApiResponseOptions = {
  status: 201,
  type: AlumniEventOpsMediaVersionResponseDto,
  description: 'Draft recorded (or the committed draft on replay)',
};

export const PUBLISH_OPERATION: ApiOperationOptions = {
  summary:
    'Publish a drafted media version after re-reading subject consent (alumni.event.media.publish)',
};

export const PUBLISH_RESPONSE: ApiResponseOptions = {
  status: 200,
  type: AlumniEventOpsMediaVersionResponseDto,
  description: 'Published (or the committed version on retry)',
};

export const PUBLISH_UNPROCESSABLE: ApiResponseNoStatusOptions = {
  description: 'ALUMNI.CONSENT.MISSING: a subject has no current media consent',
};

export const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: false,
  description:
    'Transport replay key (shared IdempotencyInterceptor); intent_id is the domain key',
};
