/** Feature 03 FR-011: the learner record families that have this lifecycle. */
export const LEARNER_RECORD_FAMILIES = [
  'student-achievement',
  'student-certificate',
  'sports-team-membership',
] as const;

export type LearnerRecordFamily = (typeof LEARNER_RECORD_FAMILIES)[number];

export const LEARNER_RECORD_ACTIONS = ['SET', 'REVOKE'] as const;
export type LearnerRecordAction = (typeof LEARNER_RECORD_ACTIONS)[number];

/** Exact tenant and school leaf of one operation (ADR-006). */
export interface LearnerRecordScope {
  tenantId: string;
  organizationId: string;
}

export interface AchievementContent {
  achievement_type: string;
  title: string;
  description?: string;
  achievement_date: string;
  academic_year_id?: string;
  term_id?: string;
  award_name?: string;
  competition_level?: string;
  position?: string;
}

/** FR-015: no issue date, issuer, number or code is ever defaulted. */
export interface CertificateContent {
  certificate_type: string;
  title: string;
  description?: string;
  valid_until?: string;
  certificate_number?: string;
}

export interface MembershipContent {
  team_id: string;
  position?: string;
  jersey_number?: number;
  joined_date?: string;
}

/** One draft request: the common record fields plus one family's content. */
export interface LearnerRecordDraft {
  intent_id: string;
  student_id: string;
  record_id?: string;
  base_version?: number;
  action?: LearnerRecordAction;
  reason?: string;
  achievement?: AchievementContent;
  certificate?: CertificateContent;
  membership?: MembershipContent;
}
