import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles, UserRole } from '../auth/roles.decorator';
import { type AssessmentReadCaller } from '../assessments/assessment-read.helper';

import { applyDecorators, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiAssessmentUnavailable } from '../assessments/assessment-delete-responses.decorator';
import { ASSESSMENT_LIST_READ_CAPABILITIES } from '../auth/role-grants/role-grant-module-adapters';
import { SchoolCapability } from '../auth/role-grants/school-capability.guard';
import { GradeAssessmentDetailReadGuard } from './grades-assessment-detail-read.guard';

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

/**
 * INV-AUTHZ-046: the grade-verification detail read (GET
 * /grades/assessments/:id/detail) is the review workspace's read-back of the
 * assessment whose publication the administrator manages. Additive: the label
 * path keeps exactly the roles and scope it has today, and a grant-only caller
 * is admitted only by a live grant of approve, publish, correct or withdraw
 * (the closed publication-duty set, imported not restated), in the schools of
 * that grant.
 */
export const GradeAssessmentDetailRead = () =>
  applyDecorators(
    UseGuards(GradeAssessmentDetailReadGuard),
    SchoolCapability(...ASSESSMENT_LIST_READ_CAPABILITIES),
    Roles(...GRADES_ASSESSMENT_READ_ROLES),
  );

/**
 * The assessment read caller of one route. `grantedSchoolIds` is passed only by
 * the detail read's additive guard, so every other route's caller (which never
 * carries it) keeps its own scope.
 */
export function assessmentRouteCaller(
  req: AuthenticatedRequest,
  grantedSchoolIds?: readonly string[],
): AssessmentReadCaller {
  return {
    userId: req.user.sub,
    roles: authorizedAssessmentRoles(req),
    ...(grantedSchoolIds?.length ? { grantedSchoolIds } : {}),
  };
}
