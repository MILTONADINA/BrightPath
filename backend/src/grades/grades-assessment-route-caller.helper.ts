import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { UserRole } from '../auth/roles.decorator';
import { type AssessmentReadCaller } from '../assessments/assessment-read.helper';

import { applyDecorators } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiAssessmentUnavailable } from '../assessments/assessment-delete-responses.decorator';

export { ApiAssessmentUpdate } from '../assessments/assessment-delete-responses.decorator';

/** Class-level OpenAPI surface of the grade-assessment routes. */
export const ApiGradesAssessments = () =>
  applyDecorators(
    ApiTags('Grade Assessments'),
    ApiBearerAuth('supabase-jwt'),
    ApiAssessmentUnavailable(),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    ApiForbiddenResponse({ description: 'Forbidden' }),
  );

export const GRADES_ASSESSMENT_READ_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.HOD,
  UserRole.PRINCIPAL,
  UserRole.EXAM_OFFICER,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
];

/** Keep the route-admitted capability set paired with DB role rows downstream. */
export function authorizedAssessmentRoles(req: AuthenticatedRequest): string[] {
  return req.authorizedRoles ?? req.userRoles ?? [];
}

export function assessmentRouteCaller(
  req: AuthenticatedRequest,
): AssessmentReadCaller {
  return {
    userId: req.user.sub,
    roles: authorizedAssessmentRoles(req),
  };
}
