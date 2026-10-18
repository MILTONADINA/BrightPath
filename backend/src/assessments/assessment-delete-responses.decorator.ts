import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';

/** The 401/403 of every guarded route (SupabaseGuard, RolesGuard). */
export const ApiGuardedErrors = () =>
  applyDecorators(
    ApiResponse({ status: 401, description: 'Unauthorized' }),
    ApiResponse({ status: 403, description: 'Forbidden - insufficient role' }),
  );

/** The one wording for the migration-gate 503 on every assessment route. */
export const ASSESSMENT_UNAVAILABLE_DESCRIPTION =
  'Service unavailable - assessment soft-delete migration pending';

export const ApiAssessmentUnavailable = () =>
  ApiResponse({
    status: 503,
    description: ASSESSMENT_UNAVAILABLE_DESCRIPTION,
  });

/**
 * A read route that only gains the migration-gate 503. An explicit
 * `@ApiResponse` removes Nest's default 200, so the success response is
 * restated here; without it the operation would document no 2xx at all.
 */
export const ApiAssessmentReadUnavailable = () =>
  applyDecorators(
    ApiResponse({ status: 200, description: 'Successful response' }),
    ApiAssessmentUnavailable(),
  );

/** The one wording for the missing-or-tombstoned parent 404 on grade writes. */
export const ASSESSMENT_NOT_FOUND_DESCRIPTION =
  'Assessment not found - deleted, or not in this tenant';

/** The grade-write 409 when the assessment maximum changed under the write. */
export const ASSESSMENT_MAX_CONFLICT_DESCRIPTION =
  'Conflict - assessment maximum changed concurrently; retry the grade write';

/**
 * Grade write routes lock their live assessment parents and answer 404 when a
 * parent is absent or tombstoned, plus the migration-gate 503.
 */
export const ApiGradeWriteErrors = () =>
  applyDecorators(
    ApiResponse({ status: 400, description: 'Bad request - invalid grade' }),
    ApiGuardedErrors(),
    ApiResponse({ status: 404, description: ASSESSMENT_NOT_FOUND_DESCRIPTION }),
    ApiResponse({
      status: 409,
      description: ASSESSMENT_MAX_CONFLICT_DESCRIPTION,
    }),
    ApiAssessmentUnavailable(),
  );

/** A grade write route: its success response plus the grade-write errors. */
export const ApiGradeWriteResponse = (status: number, description: string) =>
  applyDecorators(ApiResponse({ status, description }), ApiGradeWriteErrors());

/**
 * Error responses of the assessment edit and status routes: a concurrent
 * delete or status change, or a duplicate natural key, answers 409.
 */
export const ASSESSMENT_UPDATE_CONFLICT_DESCRIPTION =
  'Conflict - assessment was changed or deleted concurrently, or another ' +
  'assessment already uses this name, class, subject and term';

export const ApiAssessmentUpdateErrors = () =>
  applyDecorators(
    ApiResponse({
      status: 409,
      description: ASSESSMENT_UPDATE_CONFLICT_DESCRIPTION,
    }),
    ApiAssessmentUnavailable(),
  );

/** `@ApiOperation` plus the update error responses, for line-capped controllers. */
export const ApiAssessmentUpdate = (summary: string) =>
  applyDecorators(
    ApiOperation({ summary }),
    ApiResponse({
      status: 200,
      description: 'Assessment updated successfully',
    }),
    ApiResponse({
      status: 400,
      description: 'Bad request - invalid assessment',
    }),
    ApiGuardedErrors(),
    ApiResponse({ status: 404, description: 'Assessment not found' }),
    ApiAssessmentUpdateErrors(),
  );

/**
 * Error responses of the assessment delete routes beyond not-found: the
 * delete guard (400 when grades exist, 409 on a concurrent grade write) and
 * the soft-delete migration gate (503 until the migration is applied).
 */
export const ApiAssessmentDeleteErrors = () =>
  applyDecorators(
    ApiResponse({
      status: 200,
      description: 'Assessment deleted successfully',
    }),
    ApiResponse({
      status: 400,
      description: 'Bad request - assessment already has grades',
    }),
    ApiResponse({
      status: 409,
      description: 'Conflict - grades were recorded while deleting',
    }),
    ApiAssessmentUnavailable(),
  );

/** `@ApiOperation` plus the delete error responses and the 404 of a tombstoned or missing row. */
export const ApiAssessmentDelete = (summary: string) =>
  applyDecorators(
    ApiOperation({ summary }),
    ApiGuardedErrors(),
    ApiResponse({ status: 404, description: 'Assessment not found' }),
    ApiAssessmentDeleteErrors(),
  );
