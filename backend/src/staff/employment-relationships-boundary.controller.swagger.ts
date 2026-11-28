import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';

/** Swagger decorator arguments of EmploymentRelationshipsBoundaryController. */
export const CLASS_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'Unauthorized',
};
export const CLASS_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'Capability missing',
};
export const CLASS_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'Unknown, out-of-scope or disabled operation',
};
export const READ_PARTITION_OPERATION: ApiOperationOptions = {
  summary: 'Read one purpose partition of a staff member (audited)',
};
export const READ_PARTITION_200: ApiResponseOptions = {
  status: 200,
  description: 'Rows of that partition only',
};
export const SCHEDULE_EXIT_OPERATION: ApiOperationOptions = {
  summary: 'Schedule an exit at an effective instant (fences nothing now)',
};
export const SCHEDULE_EXIT_201: ApiResponseOptions = {
  status: 201,
  description: 'Exit scheduled',
};
export const SCHEDULE_EXIT_409: ApiResponseOptions = {
  status: 409,
  description: 'Exit already scheduled or intent reuse',
};
export const CANCEL_EXIT_OPERATION: ApiOperationOptions = {
  summary: 'Cancel a scheduled exit before its boundary',
};
export const CANCEL_EXIT_200: ApiResponseOptions = {
  status: 200,
  description: 'Exit cancelled',
};
export const CANCEL_EXIT_409: ApiResponseOptions = {
  status: 409,
  description: 'No cancellable exit',
};
export const RECORD_LINKAGE_OPERATION: ApiOperationOptions = {
  summary: 'Record a verified person/account/employment link with proof',
};
export const RECORD_LINKAGE_201: ApiResponseOptions = {
  status: 201,
  description: 'Link recorded',
};
export const RECORD_LINKAGE_422: ApiResponseOptions = {
  status: 422,
  description: 'Proof or distinct verifier missing',
};
