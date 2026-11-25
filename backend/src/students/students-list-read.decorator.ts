import { applyDecorators, UseGuards } from '@nestjs/common';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import { SchoolCapability } from '../auth/role-grants/school-capability.guard';
import { Roles } from '../auth/roles.decorator';
import { STUDENT_LIST_ROLES, STUDENT_STATS_ROLES } from './students-read.roles';
import { StudentsListReadGuard } from './students-list-read.guard';

/**
 * INV-AUTHZ-046: the operation whose read-back the student list and the page's
 * own aggregate are — the learner the administrator just committed into a
 * roster batch must appear, with the page's totals, in the schools of the live
 * grant that admitted the batch.
 */
export const STUDENT_LIST_READ_CAPABILITY: RoleCapability =
  'BP-LEARNER-ONBOARD-BATCH-001';

/** The learner list: additive admission, label roles unchanged. */
export const StudentListRead = () =>
  applyDecorators(
    UseGuards(StudentsListReadGuard),
    SchoolCapability(STUDENT_LIST_READ_CAPABILITY),
    Roles(...STUDENT_LIST_ROLES),
  );

/** The mounted page's own aggregate (`GET /students/stats`), same admission. */
export const StudentStatsRead = () =>
  applyDecorators(
    UseGuards(StudentsListReadGuard),
    SchoolCapability(STUDENT_LIST_READ_CAPABILITY),
    Roles(...STUDENT_STATS_ROLES),
  );
