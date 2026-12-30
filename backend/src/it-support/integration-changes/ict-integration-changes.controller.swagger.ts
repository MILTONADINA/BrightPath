import type {
  ApiHeaderOptions,
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
} from '@nestjs/swagger';
import {
  IctIntegrationChangePageDto,
  IctIntegrationChangeResponseDto,
} from './ict-integration-changes.dto';

/** Swagger decorator arguments of IctIntegrationChangesController. */
export const CLASS_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'No session',
};
export const CLASS_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'Integration capability missing (helpdesk access is refused)',
};
export const CLASS_NOT_FOUND: ApiResponseNoStatusOptions = {
  description:
    'Unknown or out-of-scope record, or operation not admitted by the release profile',
};
export const LIST_OPERATION: ApiOperationOptions = {
  summary: 'List integration configuration changes for review',
};
export const LIST_OK: ApiResponseNoStatusOptions = {
  type: IctIntegrationChangePageDto,
};
export const LIST_BAD_REQUEST: ApiResponseNoStatusOptions = {
  description: 'Invalid cursor or limit',
};
export const IDEMPOTENCY_KEY_HEADER: ApiHeaderOptions = {
  name: 'Idempotency-Key',
  required: true,
};
export const PROPOSE_OPERATION: ApiOperationOptions = {
  summary:
    'Propose a change bound to an exact provider account and environment',
};
export const PROPOSE_CREATED: ApiResponseNoStatusOptions = {
  type: IctIntegrationChangeResponseDto,
};
export const PROPOSE_BAD_REQUEST: ApiResponseNoStatusOptions = {
  description: 'Validation failed (including a secret-shaped reference)',
};
export const PROPOSE_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'Intent reused for a different request',
};
export const REVIEW_OPERATION: ApiOperationOptions = {
  summary:
    'Approve or reject; binds the exact account, environment and evidence the reviewer saw',
};
export const CHANGE_OK: ApiResponseNoStatusOptions = {
  type: IctIntegrationChangeResponseDto,
};
export const STATE_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'Version/state conflict or intent reused',
};
export const REVIEW_UNPROCESSABLE: ApiResponseNoStatusOptions = {
  description:
    'ICT.INTEGRATION.REVIEWER_REQUIRED (reviewer is the proposer) or ICT.INTEGRATION.STALE_BINDING',
};
export const APPLY_OPERATION: ApiOperationOptions = {
  summary:
    'Apply an approved change under the exact current binding (provider effect disabled, O-20-1)',
};
export const APPLY_UNPROCESSABLE: ApiResponseNoStatusOptions = {
  description:
    'ICT.INTEGRATION.REVIEWER_REQUIRED, ICT.INTEGRATION.STALE_BINDING or ICT.INTEGRATION.EFFECT_DISABLED; no effect',
};
