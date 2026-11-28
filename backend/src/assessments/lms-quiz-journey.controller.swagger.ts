import type {
  ApiHeaderOptions,
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
} from '@nestjs/swagger';
import {
  LmsQuizJourneyAttemptDto,
  LmsQuizJourneyPublicationDto,
} from './dto/lms-quiz-journey.dto';
import {
  LmsQuizJourneyAttemptPageDto,
  LmsQuizJourneyQuizPageDto,
} from './dto/lms-quiz-keys-pages-response.dto';

/** Swagger decorator arguments of LmsQuizJourneyController. */
export const NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'Unknown, foreign or unauthorized record (identical body)',
};
export const IDEMPOTENCY_KEY_HEADER: ApiHeaderOptions = {
  name: 'Idempotency-Key',
  required: true,
};
export const LIST_QUIZZES_OPERATION: ApiOperationOptions = {
  summary:
    'Staff list of published quizzes for assigned offerings (keyset, <= 100)',
};
export const LIST_QUIZZES_OK: ApiResponseNoStatusOptions = {
  type: LmsQuizJourneyQuizPageDto,
  description: 'Keyset page of LmsQuizJourneyQuizSummaryDto',
};
export const LIST_ATTEMPTS_OPERATION: ApiOperationOptions = {
  summary: 'Attempts of one published version: state and timing, no answers',
};
export const LIST_ATTEMPTS_OK: ApiResponseNoStatusOptions = {
  type: LmsQuizJourneyAttemptPageDto,
  description: 'Keyset page of LmsQuizJourneyAttemptDto',
};
export const PUBLISH_OPERATION: ApiOperationOptions = {
  summary:
    'Publish an immutable quiz version to the server-derived cohort (FR-001)',
};
export const PUBLISH_CREATED: ApiResponseNoStatusOptions = {
  type: LmsQuizJourneyPublicationDto,
};
export const PUBLISH_UNPROCESSABLE: ApiResponseNoStatusOptions = {
  description: 'LMS.QUIZ.NOT_PUBLISHABLE with every failing reason',
};
export const PUBLISH_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'STALE_BASE_VERSION or intent reused with a different request',
};
export const EXTEND_OPERATION: ApiOperationOptions = {
  summary:
    'Reasoned, attributed accommodation extension; moves the deadline only by this record',
};
export const EXTEND_CREATED: ApiResponseNoStatusOptions = {
  type: LmsQuizJourneyAttemptDto,
};
export const EXTEND_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'LMS.ATTEMPT.ALREADY_FINAL',
};
export const RECONCILE_OPERATION: ApiOperationOptions = {
  summary:
    'Reconcile an expired or indeterminate attempt to its original identity',
};
export const RECONCILE_OK: ApiResponseNoStatusOptions = {
  type: LmsQuizJourneyAttemptDto,
};
