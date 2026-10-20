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

/** 403 + 404 for scope-guarded routes that document no other 403. */
export const ApiSchoolScopeResponses = (resource: string) =>
  applyDecorators(
    ApiResponse({ status: 403, description: 'Forbidden - insufficient role' }),
    ApiSchoolScopeNotFound(resource),
  );

export const ApiStudentScopeNotFound = () => ApiSchoolScopeNotFound('Student');
export const ApiStudentScopeResponses = () =>
  ApiSchoolScopeResponses('Student');
