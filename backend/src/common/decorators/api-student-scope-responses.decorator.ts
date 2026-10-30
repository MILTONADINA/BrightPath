import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

/**
 * INV-TENANCY-013: a route behind a school-scope guard answers 404 for a
 * resource outside the caller's school (or, for a teacher, a student they do
 * not teach) - identical to "does not exist", so nothing is revealed.
 */
export const ApiSchoolScopeNotFound = (resource: string) =>
  ApiResponse({
    status: 404,
    description: `${resource} not found in the caller scope`,
  });

/** 400 for a route whose query/path params are validated (bad uuid, status, page, limit). */
export const ApiBadRequestParams = () =>
  ApiResponse({ status: 400, description: 'Invalid path or query parameter' });

/** 401 for every authenticated route. */
export const ApiUnauthorized = () =>
  ApiResponse({ status: 401, description: 'Unauthorized' });

/** 400 + 401 for an authenticated read route that validates its params. */
export const ApiBadRequestUnauthorized = () =>
  applyDecorators(ApiBadRequestParams(), ApiUnauthorized());

/** 403 for a route whose role gate is the only denial (no resource 404). */
export const ApiForbiddenRole = () =>
  ApiResponse({ status: 403, description: 'Forbidden - insufficient role' });

/**
 * 400 + 401 + 403 + 404 for scope-guarded routes that document no other 403. Any
 * `@ApiResponse` here makes Swagger drop its implicit 200, so a route that has
 * no 2xx of its own passes `ok` and the success response stays published.
 */
export const ApiSchoolScopeResponses = (resource: string, ok?: string) =>
  applyDecorators(
    ...(ok ? [ApiResponse({ status: 200, description: ok })] : []),
    ApiBadRequestUnauthorized(),
    ApiForbiddenRole(),
    ApiSchoolScopeNotFound(resource),
  );

export const ApiStudentScopeNotFound = () => ApiSchoolScopeNotFound('Student');
export const ApiStudentScopeResponses = (ok?: string) =>
  ApiSchoolScopeResponses('Student', ok);

/**
 * 409 for a write that conflicts with the record's current state (status,
 * capacity, duplicate). Pass `cause` when the conflict has one specific cause.
 */
export const ApiConflictState = (
  cause = 'the record is not in a state that allows this',
) =>
  ApiResponse({
    status: 409,
    description: `Conflict - ${cause}`,
  });
