import { Injectable } from '@nestjs/common';
import type { LmsQuizCapability } from '../common/capabilities/lms-quiz-model.capabilities';

/**
 * Where quiz capability grants come from (OWNER-GRANT-001 is open: no grant
 * routes and no per-feature grant table exist). Answers the leaf school in
 * which the actor currently holds the capability, or null when not granted.
 */
export const LMS_QUIZ_CAPABILITY_GRANTS = Symbol('LMS_QUIZ_CAPABILITY_GRANTS');

export interface LmsQuizCapabilityGrantPort {
  grantedOrganizationId(
    tenantId: string,
    actorUserId: string,
    capability: LmsQuizCapability,
  ): Promise<string | null>;
}

/** Default source: nothing is granted until an owner-approved source replaces it. */
@Injectable()
export class DenyAllLmsQuizCapabilityGrants implements LmsQuizCapabilityGrantPort {
  grantedOrganizationId(): Promise<string | null> {
    return Promise.resolve(null);
  }
}

/**
 * Versioned authority facts the spec requires on quiz and attempt rows
 * (creator assignment version, learner relationship version). No versioned
 * source exists in the current schema (class_subjects and student_enrollments
 * carry no version), so the default port answers null and the operation
 * refuses instead of inventing a constant.
 */
export const LMS_QUIZ_AUTHORITY_VERSIONS = Symbol(
  'LMS_QUIZ_AUTHORITY_VERSIONS',
);

export interface LmsQuizAnchorRef {
  classId: string;
  subjectId: string;
}

export interface LmsQuizAuthorityVersionPort {
  creatorAssignmentVersion(
    tenantId: string,
    organizationId: string,
    userId: string,
    anchor: LmsQuizAnchorRef,
  ): Promise<number | null>;
  learnerRelationshipVersion(
    tenantId: string,
    organizationId: string,
    studentId: string,
    anchor: LmsQuizAnchorRef,
  ): Promise<number | null>;
}

@Injectable()
export class UnresolvedLmsQuizAuthorityVersions implements LmsQuizAuthorityVersionPort {
  creatorAssignmentVersion(): Promise<number | null> {
    return Promise.resolve(null);
  }
  learnerRelationshipVersion(): Promise<number | null> {
    return Promise.resolve(null);
  }
}
