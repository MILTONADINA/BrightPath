/**
 * Swagger decorator options for tertiary-attendance-decisions.controller,
 * held as named constants so the controller stays under its line cap.
 * Each constant is typed with its decorator's own options type; the
 * generated OpenAPI document is unchanged.
 */
import type {
  ApiOperationOptions,
  ApiParamOptions,
  ApiResponseNoStatusOptions,
} from '@nestjs/swagger';
import {
  TertiaryEligibilityDecisionViewDto,
  TertiaryEligibilityHistoryPageDto,
  TertiaryExamEligibilityViewDto,
  TertiaryProjectionViewDto,
} from './dto/tertiary-attendance-decisions.dto';

export const CONTROLLER_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'Unauthorized',
};
export const CONTROLLER_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED or no school scope',
};
export const PROJECTION_OPERATION: ApiOperationOptions = {
  summary:
    'Read a learner attendance projection (counts and completeness, never a verdict)',
};
export const PROJECTION_OK: ApiResponseNoStatusOptions = {
  type: TertiaryProjectionViewDto,
};
export const PROJECTION_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND (opacity)',
};
export const RECORD_OPERATION: ApiOperationOptions = {
  summary:
    'Record an eligibility decision, override or correction (linked version)',
};
export const RECORD_CREATED: ApiResponseNoStatusOptions = {
  type: TertiaryEligibilityDecisionViewDto,
};
export const RECORD_CONFLICT: ApiResponseNoStatusOptions = {
  description:
    'TERTIARY_ATTENDANCE.POLICY.MISSING, TERTIARY_ATTENDANCE.EVIDENCE.PENDING, TERTIARY_ATTENDANCE.BASE.STALE or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
};
export const HISTORY_OPERATION: ApiOperationOptions = {
  summary: 'Append-only decision chain with supersedes links',
};
export const HISTORY_PARAM_ID: ApiParamOptions = { name: 'id', format: 'uuid' };
export const HISTORY_OK: ApiResponseNoStatusOptions = {
  type: TertiaryEligibilityHistoryPageDto,
};
export const HISTORY_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND (opacity)',
};
export const EXAM_ELIGIBILITY_OPERATION: ApiOperationOptions = {
  summary:
    'Exam-registration eligibility on the attendance dimension (decision state only)',
};
export const EXAM_ELIGIBILITY_PARAM_ID: ApiParamOptions = {
  name: 'id',
  format: 'uuid',
  description: 'Exam reference',
};
export const EXAM_ELIGIBILITY_OK: ApiResponseNoStatusOptions = {
  type: TertiaryExamEligibilityViewDto,
};
export const EXAM_ELIGIBILITY_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'TERTIARY_ATTENDANCE.BASE.STALE',
};
export const EXAM_ELIGIBILITY_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND (opacity)',
};
