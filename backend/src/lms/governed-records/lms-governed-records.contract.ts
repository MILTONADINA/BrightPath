import type { Prisma } from '@prisma/client';

export const LMS_GOVERNED_FAMILIES = [
  'discussion-holds',
  'discussion-retention',
  'offline-quiz-proofs',
] as const;
export type GovernedFamily = (typeof LMS_GOVERNED_FAMILIES)[number];

/**
 * Stored family, the approver family a school names for it and the operation id.
 * Naming a person admits nothing (feature-30 FR-029): every write also needs
 * the operation admitted.
 */
export const GOVERNED = {
  'discussion-holds': {
    stored: 'discussion_hold',
    approver: 'lms.discussion_holds',
    operation: 'lms.discussion.hold',
    actions: ['place', 'release'],
  },
  'discussion-retention': {
    stored: 'discussion_retention',
    approver: 'lms.discussion_retention',
    operation: 'lms.discussion.retention_plan',
    actions: ['approve', 'withdraw'],
  },
  'offline-quiz-proofs': {
    stored: 'offline_quiz_proof',
    approver: 'lms.offline_quiz_proofs',
    operation: 'lms.offline.quiz.proof',
    actions: ['record', 'withdraw'],
  },
} as const;

export type GovernedAction =
  (typeof GOVERNED)[GovernedFamily]['actions'][number];

export interface GovernedActor {
  tenantId: string;
  schoolId: string;
  personId: string;
}

export interface GovernedDraftInput {
  intentId: string;
  baseVersion: number;
  action: GovernedAction;
  reason: string;
  evidenceRef: string;
  payload: Record<string, unknown>;
}

export interface GovernedPublishInput {
  intentId: string;
  effectiveUntil?: Date;
}

/** The two authorities a record needs; neither is derived from a route role. */
export interface LmsGovernedAuthority {
  /** Throws a stable refusal unless the school named this person. */
  requireNamedApprover(
    schoolId: string,
    family: string,
    personId: string,
    transaction?: Prisma.TransactionClient,
  ): Promise<void>;
  isCurrentStaff(
    transaction: Prisma.TransactionClient,
    tenantId: string,
    schoolId: string,
    personId: string,
  ): Promise<boolean>;
}
export const LMS_GOVERNED_AUTHORITY = Symbol('LMS_GOVERNED_AUTHORITY');

/** Whether the release admits one governed operation (feature-67 FR-013.c). */
export interface LmsGovernedAdmission {
  isAdmitted(
    actor: GovernedActor,
    operation: string,
    transaction: Prisma.TransactionClient,
  ): Promise<boolean>;
}
export const LMS_GOVERNED_ADMISSION = Symbol('LMS_GOVERNED_ADMISSION');
export const REFUSE_GOVERNED_ADMISSION: LmsGovernedAdmission = {
  isAdmitted: () => Promise.resolve(false),
};

export interface GovernedRow {
  id: string;
  family: string;
  chain_id: string;
  version_no: number;
  stage: string;
  action: string;
  contribution_id: string | null;
  hold_ref: string | null;
  plan_key: string | null;
  policy_ref: string | null;
  profile_id: string | null;
  proof_kind: string | null;
  receipt_ref: string | null;
  item_count: number;
  reason: string;
  evidence_ref: string;
  drafter_id: string;
  publisher_id: string | null;
  draft_id: string | null;
  record_ref: string | null;
  request: string;
  effective_from: Date;
  effective_until: Date | null;
}
