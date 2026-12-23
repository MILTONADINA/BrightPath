/**
 * BP-ENROLMENT-CREATE-001: the wire shapes of the two enrolment writes. They
 * mirror CreateEnrolmentPrerequisiteDto, CreateEnrolmentMembershipDto and their
 * views (the generated client publishes operations, not DTO types). The writes
 * are sent by `useEnrolmentWrite`, the one place that mints their intent id.
 */

export interface PrerequisiteBody {
  organization_id: string;
  learner_id: string;
  prerequisite_kind: string;
  intent_id: string;
}

export interface PrerequisiteRecord {
  id: string;
  organization_id: string;
  learner_id: string;
  prerequisite_kind: string;
  authorized_at: string;
  consumed: boolean;
}

export interface MembershipBody {
  organization_id: string;
  learner_id: string;
  cohort_version_id: string;
  effective_from: string;
  prerequisite_record_id: string;
  intent_id: string;
}

export interface Membership {
  id: string;
  effective_from: string;
  status: string;
}
