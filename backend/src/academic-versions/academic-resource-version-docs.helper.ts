import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiResponse } from '@nestjs/swagger';
import {
  AcademicResourceChangeViewDto,
  AcademicResourceLinkedViewDto,
  AcademicResourceRevalidationDto,
} from './academic-resource-version-facility.dto';

/**
 * Swagger metadata of the resource writes and the invalidated-bookings read,
 * kept here so the controller stays under its 150-line cap.
 */
export function ApiResourcePublishCreated() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Define a resource (no booking, access or safety certification); idempotent by intent_id',
    }),
    ApiResponse({ status: 201, type: AcademicResourceLinkedViewDto }),
    ApiResponse({
      status: 409,
      description: 'ACADEMIC_VERSION_INTENT_REUSED',
    }),
    ApiResponse({
      status: 422,
      description: 'ACADEMIC_RESOURCE_VALUE_INVALID',
    }),
  );
}

export function ApiResourceChangeCreated() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Append the next version of a resource; earlier versions stay referenceable. ' +
        'Reports the future bookings the change invalidates; rewrites none.',
    }),
    ApiResponse({ status: 201, type: AcademicResourceChangeViewDto }),
    ApiResponse({
      status: 409,
      description: 'ACADEMIC_VERSION_STALE or ACADEMIC_VERSION_INTENT_REUSED',
    }),
    ApiResponse({
      status: 422,
      description: 'ACADEMIC_RESOURCE_VALUE_INVALID',
    }),
  );
}

export function ApiResourceBookingsOk() {
  return applyDecorators(
    ApiOperation({
      summary:
        'Bookings one superseding version invalidated, a page of at most 100; reads only',
    }),
    ApiOkResponse({ type: AcademicResourceRevalidationDto }),
    ApiResponse({ status: 404, description: 'ACADEMIC_VERSION_NOT_FOUND' }),
    ApiResponse({
      status: 422,
      description: 'ACADEMIC_RESOURCE_VALUE_INVALID',
    }),
  );
}
