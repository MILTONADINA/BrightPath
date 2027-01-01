/**
 * Feature 67 FR-013.a to FR-013.c and feature 69 FR-002.a: the three governed
 * records. A drafter holds the family's named capability; a different person
 * the school named publishes.
 */
export const LMS_GOVERNED_FAMILIES = [
  'discussion-holds',
  'discussion-retention',
  'offline-quiz-proofs',
] as const;
export type GovernedFamily = (typeof LMS_GOVERNED_FAMILIES)[number];

export const GOVERNED = {
  'discussion-holds': {
    stored: 'discussion_hold',
    drafter: 'lms.discussion.hold.draft',
    approver: 'lms.discussion_holds',
    operation: 'lms.discussion.hold',
    actions: ['place', 'release'],
  },
  'discussion-retention': {
    stored: 'discussion_retention',
    drafter: 'lms.discussion.retention_plan.draft',
    approver: 'lms.discussion_retention',
    operation: 'lms.discussion.retention_plan',
    actions: ['approve', 'withdraw'],
  },
  'offline-quiz-proofs': {
    stored: 'offline_quiz_proof',
    drafter: 'lms.offline.quiz.proof.draft',
    approver: 'lms.offline_quiz_proofs',
    operation: 'lms.offline.quiz.proof',
    actions: ['record', 'withdraw'],
  },
} as const;

export interface PlanItem {
  kind: string;
  contributionId: string;
}

/** The subject of one record; each family fills only its own fields. */
export interface GovernedSubject {
  contributionId?: string;
  planKey?: string;
  policyRef?: string;
  items?: PlanItem[];
  profileId?: string;
  proofKind?: string;
  receiptRef?: string;
}

export interface GovernedDraftInput extends GovernedSubject {
  intentId: string;
  baseVersion: number;
  action: string;
  reason: string;
}

export interface GovernedRow {
  id: string;
  family: string;
  chain_id: string;
  version_no: number;
  stage: string;
  action: string;
  contribution_id: string | null;
  plan_key: string | null;
  policy_ref: string | null;
  profile_id: string | null;
  proof_kind: string | null;
  receipt_ref: string | null;
  reason: string;
  drafter_id: string;
  publisher_id: string | null;
  record_ref: string | null;
  request_digest: string;
  created_at: Date;
  items?: { item_kind: string; contribution_id: string }[];
}
