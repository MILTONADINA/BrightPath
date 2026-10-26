import { applyDecorators, type Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
import {
  EnrollmentListItemResponseDto,
  EnrollmentListResponseDto,
  EnrollmentRowResponseDto,
} from './dto/enrollment-list-response.dto';
import {
  EnrollmentByClassDetailedItemDto,
  EnrollmentByClassItemDto,
  EnrollmentByStudentDetailedItemDto,
  EnrollmentByStudentItemDto,
} from './dto/enrollment-read-response.dto';
import {
  ApiBadRequestUnauthorized,
  ApiForbiddenRole,
  ApiSchoolScopeResponses,
} from '../common/decorators/api-student-scope-responses.decorator';

/** The typed 200 of `GET /enrollments`: a description-only 200 publishes no schema. */
export const ApiEnrollmentListOk = () =>
  applyDecorators(
    ApiResponse({
      status: 200,
      description: 'Enrollments returned',
      type: EnrollmentListResponseDto,
    }),
    ApiBadRequestUnauthorized(),
    ApiForbiddenRole(),
  );

/** `GET /enrollments/stats`: a description-only 200 plus the 400/401/403 of a role-gated read. */
export const ApiEnrollmentStatsOk = () =>
  applyDecorators(
    ApiResponse({ status: 200, description: 'Enrollment statistics returned' }),
    ApiBadRequestUnauthorized(),
    ApiForbiddenRole(),
  );

/**
 * The typed 200 of an enrolment read that returns a row or a plain array of
 * rows. `ApiSchoolScopeResponses` only publishes a description for its 200, so
 * a read that wants a schema passes its type through `okType`.
 */
export const ApiEnrollmentRowOk = (
  description: string,
  type: Type<unknown>,
  isArray = false,
) => ApiResponse({ status: 200, description, type, isArray });

/** A typed array 200 plus the school-scope 400/401/403/404 of its resource. */
const scopedArrayOk = (
  resource: string,
  description: string,
  type: Type<unknown>,
) =>
  applyDecorators(
    ApiEnrollmentRowOk(description, type, true),
    ApiSchoolScopeResponses(resource),
  );

export const ApiEnrollmentsByStudentOk = () =>
  scopedArrayOk(
    'Student',
    'Student enrollments returned',
    EnrollmentByStudentItemDto,
  );
export const ApiEnrollmentsByStudentDetailedOk = () =>
  scopedArrayOk(
    'Student',
    'Detailed enrollments returned',
    EnrollmentByStudentDetailedItemDto,
  );
export const ApiEnrollmentsByClassOk = () =>
  scopedArrayOk(
    'Class section',
    'Class enrollments returned',
    EnrollmentByClassItemDto,
  );
export const ApiEnrollmentsByClassDetailedOk = () =>
  scopedArrayOk(
    'Class section',
    'Detailed class enrollments returned',
    EnrollmentByClassDetailedItemDto,
  );
/** `GET /enrollments/{id}` returns the list-item shape (row + student + section refs). */
export const ApiEnrollmentOneOk = () =>
  ApiEnrollmentRowOk(
    'Enrollment returned successfully',
    EnrollmentListItemResponseDto,
  );

/** `GET /enrollments/check`: the matching enrolment, or `null` when none. */
export const ApiEnrollmentCheckOk = () =>
  applyDecorators(
    ApiExtraModels(EnrollmentRowResponseDto),
    ApiResponse({
      status: 200,
      description: 'Enrollment, or null if none',
      schema: {
        nullable: true,
        allOf: [{ $ref: getSchemaPath(EnrollmentRowResponseDto) }],
      },
    }),
    ApiSchoolScopeResponses('Student'),
  );
