import type {
  ApiOperationOptions,
  ApiParamOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';

/** Swagger argument objects of the controller routes, kept out of the capped file. */

export const CREATE_ALUMNI_OPERATION: ApiOperationOptions = {
  summary:
    'Disabled (FR-002): profiles only via invitation and binding; RELEASE.OPERATION.DISABLED',
};

export const CREATE_ALUMNI_RESPONSE: ApiResponseOptions = {
  status: 404,
  description: 'RELEASE.OPERATION.DISABLED',
};

export const FIND_ALL_ALUMNI_OPERATION: ApiOperationOptions = {
  summary: 'List all alumni',
};

export const FIND_ALL_ALUMNI_RESPONSE: ApiResponseOptions = {
  status: 200,
  description: 'List of alumni',
};

export const FIND_ALUMNI_OPERATION: ApiOperationOptions = {
  summary: 'Get alumni by ID',
};

export const FIND_ALUMNI_PARAM: ApiParamOptions = {
  name: 'id',
  type: 'string',
  format: 'uuid',
};

export const FIND_ALUMNI_RESPONSE: ApiResponseOptions = {
  status: 200,
  description: 'Alumni details',
};

export const UPDATE_ALUMNI_OPERATION: ApiOperationOptions = {
  summary: 'Update an alumni record',
};

export const UPDATE_ALUMNI_PARAM: ApiParamOptions = {
  name: 'id',
  type: 'string',
  format: 'uuid',
};

export const UPDATE_ALUMNI_RESPONSE: ApiResponseOptions = {
  status: 200,
  description: 'Alumni record updated',
};

export const DELETE_ALUMNI_OPERATION: ApiOperationOptions = {
  summary: 'Delete an alumni record',
};

export const DELETE_ALUMNI_PARAM: ApiParamOptions = {
  name: 'id',
  type: 'string',
  format: 'uuid',
};

export const DELETE_ALUMNI_RESPONSE: ApiResponseOptions = {
  status: 200,
  description: 'Alumni record deleted',
};

export const CONVERT_TO_ALUMNI_OPERATION: ApiOperationOptions = {
  summary:
    'Disabled (FR-002): replaced by eligibility and invitation; RELEASE.OPERATION.DISABLED',
};

export const CONVERT_TO_ALUMNI_PARAM: ApiParamOptions = {
  name: 'studentId',
  type: 'string',
  format: 'uuid',
};

export const CONVERT_TO_ALUMNI_RESPONSE: ApiResponseOptions = {
  status: 404,
  description: 'RELEASE.OPERATION.DISABLED',
};

export const FIND_ALL_ALUMNI_NOT_FOUND: ApiResponseNoStatusOptions = {
  description:
    'RELEASE.OPERATION.DISABLED: `search` (directory use) moved to GET /alumni/directory (feature 45)',
};
