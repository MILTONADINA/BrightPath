import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';
import { LmsAssignmentJourneyLegacyResultResponseDto as ResultOut } from './journey/legacy/lms-assignment-legacy.dto';

/** Swagger decorator arguments of AssignmentSubmissionsController. */
export const CLASS_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'Unauthorized',
};
export const CLASS_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'Forbidden',
};
export const SUBMIT_OPERATION: ApiOperationOptions = {
  summary: 'Student submits work (legacy-anchored assignments only)',
  deprecated: true,
  description:
    'Deprecated; use POST /lms/assignments/:id/submit. Denied unless the release profile admits it.',
};
export const SUBMIT_201: ApiResponseOptions = {
  status: 201,
  description: 'Submission created or updated',
};
export const SUBMIT_404: ApiResponseOptions = {
  status: 404,
  description: 'Not found or RELEASE.OPERATION.DISABLED',
};
export const SAVE_DRAFT_OPERATION: ApiOperationOptions = {
  summary: 'Student saves an in-progress draft submission',
};
export const SAVE_DRAFT_200: ApiResponseOptions = {
  status: 200,
  description: 'Draft created or updated',
};
export const SAVE_DRAFT_400: ApiResponseOptions = {
  status: 400,
  description: 'Assignment not open',
};
export const ASSIGNMENT_404: ApiResponseOptions = {
  status: 404,
  description: 'Assignment not found',
};
export const LIST_FOR_ASSIGNMENT_OPERATION: ApiOperationOptions = {
  summary: 'List submissions for an assignment (grading view)',
};
export const LIST_FOR_ASSIGNMENT_200: ApiResponseOptions = {
  status: 200,
  description: 'Submissions returned',
};
export const GRADE_OPERATION: ApiOperationOptions = {
  summary: 'Grade a submission as a new superseding result version',
  deprecated: true,
};
export const RESULT_201: ApiResponseOptions = {
  status: 201,
  description: 'New result version',
  type: ResultOut,
};
export const RESULT_200: ApiResponseOptions = {
  status: 200,
  description: 'Replay of the same intent',
  type: ResultOut,
};
export const RESULT_409: ApiResponseOptions = {
  status: 409,
  description: 'STALE_BASE_RESULT, POLICY_REQUIRED or INTENT_REUSED',
};
export const GRADE_422: ApiResponseOptions = {
  status: 422,
  description: 'SCORE_OUT_OF_RANGE',
};
export const RETURN_SUBMISSION_OPERATION: ApiOperationOptions = {
  summary: 'Return a result as a new RETURNED version (review rule required)',
  deprecated: true,
};
export const GET_STUDENT_SUBMISSION_OPERATION: ApiOperationOptions = {
  summary: 'Get the calling student submission',
};
export const GET_STUDENT_SUBMISSION_200: ApiResponseOptions = {
  status: 200,
  description: 'Submission or null',
};
