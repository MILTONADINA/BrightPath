import { applyDecorators, UseGuards } from '@nestjs/common';
import {
  ASSESSMENT_LIST_READ_CAPABILITIES,
  academicPublicationListACapabilities,
} from '../auth/role-grants/role-grant-module-adapters';
import { SchoolCapability } from '../auth/role-grants/school-capability.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { TeacherGrantReadGuard } from '../attendance/teacher-grant-read.guard';
import { ASSESSMENT_READ_ROLES } from './assessment-read-roles';
import { AssessmentListReadGuard } from './assessments-list-read.guard';

/**
 * The label admission of the assessment detail reads (by id, statistics,
 * grades): exactly the roles these routes admit today, unchanged.
 */
export const AssessmentReadRoles = () =>
  applyDecorators(UseGuards(RolesGuard), Roles(...ASSESSMENT_READ_ROLES));

/**
 * INV-AUTHZ-046 / FR-004: GET /assessments/:id names the assessment a teacher
 * is entering grades for. Additive: the label audience is AssessmentReadRoles'
 * own; a grant-only teacher is admitted by the duty of the draft cohort read.
 */
export const AssessmentByIdRead = () =>
  applyDecorators(
    UseGuards(TeacherGrantReadGuard),
    SchoolCapability(
      ...academicPublicationListACapabilities(
        'academic-publication.grade.draft.cohort.read',
      ),
    ),
    Roles(...ASSESSMENT_READ_ROLES),
  );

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
