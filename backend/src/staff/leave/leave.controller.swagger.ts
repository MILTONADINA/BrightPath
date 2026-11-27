/**
 * Swagger decorator options for leave.controller,
 * held as named constants so the controller stays under its line cap.
 * Each constant is typed with its decorator's own options type; the
 * generated OpenAPI document is unchanged.
 */
import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
} from '@nestjs/swagger';
import {
  WorkLeaveLeaveBalanceViewDto,
  WorkLeaveLeaveDecisionViewDto,
  WorkLeaveLeaveRequestPageDto,
  WorkLeaveLeaveRequestViewDto,
} from '../work-leave/dto/work-leave-leave-response.dto';

export const CONTROLLER_BAD_REQUEST: ApiResponseNoStatusOptions = {
  description: 'Validation failed or unknown field',
};
export const CONTROLLER_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'Unauthorized',
};
export const CONTROLLER_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'Capability not granted or separation of duties',
};
export const CONTROLLER_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'Not found in caller scope',
};
export const CREATE_REQUEST_OPERATION: ApiOperationOptions = {
  summary:
    'Request leave for yourself under the effective signed policy version',
};
export const CREATE_REQUEST_CREATED: ApiResponseNoStatusOptions = {
  type: WorkLeaveLeaveRequestViewDto,
};
export const CREATE_REQUEST_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'No signed policy version or leave type (no defaults)',
};
export const FIND_ALL_OPERATION: ApiOperationOptions = {
  summary: 'Keyset list (<= 100); managed scope is category and dates only',
};
export const FIND_ALL_OK: ApiResponseNoStatusOptions = {
  type: WorkLeaveLeaveRequestPageDto,
};
export const DECIDE_OPERATION: ApiOperationOptions = {
  summary:
    'Approve, partly approve or reject with reason; ledger entry in one transaction',
};
export const DECIDE_CREATED: ApiResponseNoStatusOptions = {
  type: WorkLeaveLeaveDecisionViewDto,
};
export const DECIDE_CONFLICT: ApiResponseNoStatusOptions = {
  description:
    'Stale version, double decision, insufficient balance or conflicted decider',
};
export const CANCEL_OPERATION: ApiOperationOptions = {
  summary: 'Cancel (owner or decider); a debit is refunded through the ledger',
};
export const CANCEL_OK: ApiResponseNoStatusOptions = {
  type: WorkLeaveLeaveRequestViewDto,
};
export const CANCEL_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'Stale version or state not cancellable',
};
export const GET_BALANCE_OPERATION: ApiOperationOptions = {
  summary:
    'Exact balance per leave type as the ledger SUM (self or employment.leave.read)',
};
export const GET_BALANCE_OK: ApiResponseNoStatusOptions = {
  type: WorkLeaveLeaveBalanceViewDto,
};
