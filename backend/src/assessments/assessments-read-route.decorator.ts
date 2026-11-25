import { applyDecorators, UseGuards } from '@nestjs/common';
import { ASSESSMENT_LIST_READ_CAPABILITIES } from '../auth/role-grants/role-grant-module-adapters';
import { SchoolCapability } from '../auth/role-grants/school-capability.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ASSESSMENT_READ_ROLES } from './assessment-read-roles';
import { AssessmentListReadGuard } from './assessments-list-read.guard';

/**
 * The label admission of the assessment detail reads (by id, statistics,
 * grades): exactly the roles these routes admit today, unchanged.
 */
export const AssessmentReadRoles = () =>
  applyDecorators(UseGuards(RolesGuard), Roles(...ASSESSMENT_READ_ROLES));

/**
 * INV-AUTHZ-046: the assessment LIST read (GET /assessments) is the input
 * reference of the publication duties — the administrator picks the assessment
 * whose publication they manage (BP-GRADE-APPROVE-001 first, then PUBLISH /
 * CORRECT / WITHDRAW). The admission is additive: the label path keeps exactly
 * the roles and scope it has today, and a grant-only caller is admitted only by
 * a live grant of one of those duties, in the schools of that grant.
 */
export const AssessmentListRead = () =>
  applyDecorators(
    UseGuards(AssessmentListReadGuard),
    SchoolCapability(...ASSESSMENT_LIST_READ_CAPABILITIES),
    Roles(...ASSESSMENT_READ_ROLES),
  );
