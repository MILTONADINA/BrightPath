import type {
  ApiHeaderOptions,
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';
import { LmsAssignmentJourneyDeliveryRetryResultDto } from './dto/lms-assignment-journey.dto';
import {
  LmsAssignmentJourneyDeliveryPageDto,
  LmsAssignmentJourneyLatenessReviewViewDto,
  LmsAssignmentJourneyPublicationViewDto,
} from './dto/lms-assignment-journey-response.dto';

/** Swagger decorator arguments of LmsAssignmentJourneyController. */
export const IDEMPOTENCY_HEADER: ApiHeaderOptions = {
  name: 'Idempotency-Key',
  required: true,
  description: 'Durable idempotency key',
};
export const CLASS_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'Unauthorized',
};
export const CLASS_404: ApiResponseOptions = {
  status: 404,
  description: 'Not found or RELEASE.OPERATION.DISABLED',
};
export const PUBLISH_OPERATION: ApiOperationOptions = {
  summary:
    'Publish an immutable assignment version to the server-derived audience',
};
export const PUBLISH_201: ApiResponseOptions = {
  status: 201,
  type: LmsAssignmentJourneyPublicationViewDto,
  description: '{ publicationId, version, audienceCount }',
};
export const PUBLISH_200: ApiResponseOptions = {
  status: 200,
  type: LmsAssignmentJourneyPublicationViewDto,
  description: 'Replay of the same intent',
};
export const CAPABILITY_403: ApiResponseOptions = {
  status: 403,
  description: 'LMS.ASSIGNMENT.CAPABILITY_REQUIRED',
};
export const PUBLISH_409: ApiResponseOptions = {
  status: 409,
  description: 'LMS.ASSIGNMENT.STALE_VERSION or INTENT_REUSED',
};
export const PUBLISH_422: ApiResponseOptions = {
  status: 422,
  description: 'LMS.ASSIGNMENT.AUDIENCE_EMPTY',
};
export const DELIVERIES_OPERATION: ApiOperationOptions = {
  summary: 'Per-recipient delivery state of a publication',
};
export const DELIVERIES_200: ApiResponseOptions = {
  status: 200,
  type: LmsAssignmentJourneyDeliveryPageDto,
  description: 'Cursor page of { recipientRef, channel, state, updatedAt }',
};
export const RETRY_DELIVERY_OPERATION: ApiOperationOptions = {
  summary:
    'Re-arm one unfinished external delivery under its existing effect key (never republishes)',
};
export const RETRY_DELIVERY_201: ApiResponseOptions = {
  status: 201,
  type: LmsAssignmentJourneyDeliveryRetryResultDto,
  description: '{ deliveryId, state }',
};
export const RETRY_DELIVERY_409: ApiResponseOptions = {
  status: 409,
  description:
    'DELIVERY_NOT_RETRYABLE or DELIVERY_DISPATCH_DISABLED (state unchanged)',
};
export const REVIEW_LATENESS_OPERATION: ApiOperationOptions = {
  summary: 'Record a typed review outcome for late or indeterminate work',
};
/** `replayAware`: a new review answers 201, the same review replayed 200, with one body shape. */
export const REVIEW_LATENESS_201: ApiResponseOptions = {
  status: 201,
  type: LmsAssignmentJourneyLatenessReviewViewDto,
  description: 'New lateness fact version',
};
export const REVIEW_LATENESS_200: ApiResponseOptions = {
  status: 200,
  type: LmsAssignmentJourneyLatenessReviewViewDto,
  description: 'Replay of the same review',
};
export const REVIEW_LATENESS_409: ApiResponseOptions = {
  status: 409,
  description: 'REVIEW_NOT_OPEN or POLICY_REQUIRED',
};
