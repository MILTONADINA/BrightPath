import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';

/** Swagger decorator arguments of EmploymentRelationshipsController. */
export const CLASS_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'Unauthorized',
};
export const CLASS_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'Capability missing',
};
export const CLASS_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'Unknown, out-of-scope or disabled operation',
};
export const CREATE_OPERATION: ApiOperationOptions = {
  summary: 'Create an employment relationship (grants no access)',
};
export const CREATE_201: ApiResponseOptions = {
  status: 201,
  description: 'Created; access_granted is always false',
};
export const CREATE_409: ApiResponseOptions = {
  status: 409,
  description: 'Overlapping active employment or intent reuse',
};
export const CREATE_422: ApiResponseOptions = {
  status: 422,
  description: 'Missing contract proof',
};
export const ADD_VERSION_OPERATION: ApiOperationOptions = {
  summary: 'Append an effective-dated terms version (compare-and-set)',
};
export const ADD_VERSION_201: ApiResponseOptions = {
  status: 201,
  description: 'Version appended',
};
export const ADD_VERSION_409: ApiResponseOptions = {
  status: 409,
  description: 'Version conflict or overlap',
};
export const LIST_OPERATION: ApiOperationOptions = {
  summary: 'List employments (minimized projection, keyset page <= 100)',
};
export const LIST_200: ApiResponseOptions = {
  status: 200,
  description: 'One page of employments',
};
export const FIND_ONE_OPERATION: ApiOperationOptions = {
  summary: 'Read one employment (assignment projection only)',
};
export const FIND_ONE_200: ApiResponseOptions = {
  status: 200,
  description: 'Minimized employment projection',
};
