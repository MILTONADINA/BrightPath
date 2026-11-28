import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';
import { AlumniEventModelViewResponseDto } from './dto/alumni-event-model-response.dto';

/** Swagger argument objects of the controller routes, kept out of the capped file. */

export const CREATE_OPERATION: ApiOperationOptions = {
  summary:
    'Create a draft event version (local interval, location and policy references)',
};

export const CREATE_RESPONSE: ApiResponseOptions = {
  status: 201,
  type: AlumniEventModelViewResponseDto,
  description: 'Created',
};

export const UPDATE_OPERATION: ApiOperationOptions = {
  summary: 'Append a new event version (CAS on expected_version)',
};

export const PUBLISH_OPERATION: ApiOperationOptions = {
  summary: 'Publish the exact version; refusals name every missing contract',
};

export const PUBLISH_RESPONSE: ApiResponseOptions = {
  status: 200,
  type: AlumniEventModelViewResponseDto,
  description: 'OK',
};

export const LIST_OPERATION: ApiOperationOptions = {
  summary: 'Keyset page of leaf-scoped events (limit <= 100)',
};

export const GET_OPERATION: ApiOperationOptions = {
  summary: 'One event with its current version',
};

export const CREATE_UNPROCESSABLE: ApiResponseNoStatusOptions = {
  description: 'Unresolved reference or disabled provider session',
};

export const PUBLISH_UNPROCESSABLE: ApiResponseNoStatusOptions = {
  description: 'Ambiguous local time, unvalidated location or missing policy',
};
