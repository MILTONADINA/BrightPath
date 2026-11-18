import { APP_ROLES, type AppRole } from '../auth/app-roles';

/**
 * Roles whose advertised workflow includes authoring course/research material.
 * Route admission is only the first layer: mutations remain tenant-scoped and
 * `assertCourseMaterialOwner` restricts a non-privileged author to their own
 * rows.
 */
export const LMS_MATERIAL_AUTHOR_ROLES: AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.HOD,
  APP_ROLES.TEACHER,
  APP_ROLES.PROFESSOR,
  APP_ROLES.ASSOCIATE_PROFESSOR,
  APP_ROLES.SENIOR_LECTURER,
  APP_ROLES.LECTURER,
  APP_ROLES.ASSISTANT_LECTURER,
  APP_ROLES.TUTORIAL_ASSISTANT,
  APP_ROLES.RESEARCH_ASSISTANT,
];

export const LMS_MATERIAL_READ_ROLES: AppRole[] = [
  ...LMS_MATERIAL_AUTHOR_ROLES,
  APP_ROLES.PARENT,
  APP_ROLES.STUDENT,
];

export const LMS_ASSIGNMENT_AUTHOR_ROLES: AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.HOD,
  APP_ROLES.TEACHER,
];

export const LMS_FORUM_AUTHOR_ROLES: AppRole[] = [
  ...LMS_ASSIGNMENT_AUTHOR_ROLES,
  APP_ROLES.REGISTRAR,
];

/**
 * Roles that may review a material draft (FR-009). A review is its own
 * capability: a plain author role does not hold it, and where the school's
 * policy requires separation the reviewer must also differ from the author.
 */
export const LMS_MATERIAL_REVIEW_ROLES: AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.HOD,
];

/**
 * Roles that may sign a new version of a school's LMS content policy (FR-006,
 * LB-07). School leadership only: an author or reviewer role cannot set the
 * categories and limits its own material is checked against.
 */
export const LMS_CONTENT_POLICY_SIGN_ROLES: AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
];
