import { Inject, SetMetadata } from '@nestjs/common';
import {
  PROGRESSION_READ_CAPABILITIES,
  TRANSFER_READ_CAPABILITIES,
  type LearnerMembershipCapability,
} from '../common/capabilities/learner-membership.capabilities';

/**
 * ADR-007 operation admission for feature 22 (FR-005). Every learner-membership
 * route declares its id through @LearnerMembershipRoute(...);
 * LearnerMembershipOperationGuard answers RELEASE.OPERATION.DISABLED unless the
 * release profile admits that id.
 */
export const LEARNER_MEMBERSHIP_OPERATION_IDS = [
  'PROGRESSION_DECISION_RECORD',
  'PROGRESSION_DECISION_CORRECT',
  'PROGRESSION_DECISION_LIST',
  'PROGRESSION_HISTORY_READ',
  'PROGRESSION_REENTRY_RECORD',
  'PROGRESSION_BATCH_CREATE',
  'PROGRESSION_BATCH_READ',
  'PROGRESSION_BATCH_LIST',
  'PROGRESSION_BATCH_RESUME',
  'TRANSFER_OPEN',
  'TRANSFER_SOURCE_DECISION',
  'TRANSFER_DESTINATION_DECISION',
  'TRANSFER_HANDOVER',
  'TRANSFER_ADMIT',
  'TRANSFER_EXPORT',
  'TRANSFER_COMPENSATE',
  'TRANSFER_LIST',
  'TRANSFER_READ',
  // The school's governed progression policy lifecycle (J165).
  'PROGRESSION_POLICY_DRAFT',
  'PROGRESSION_POLICY_APPROVE',
  'PROGRESSION_POLICY_LIST',
  'PROGRESSION_POLICY_READ',
  // The school's own references a policy cites (FR-012 (f)).
  'PROGRESSION_POLICY_REFERENCE_ADD',
  'PROGRESSION_POLICY_REFERENCE_LIST',
  // Legacy routes that imply promotion, graduation or transfer (Rollout step 4).
  'LEGACY_ENROLLMENT_PROMOTE',
  'LEGACY_ENROLLMENT_BATCH_PROMOTE',
  'LEGACY_ENROLLMENT_TRANSFER',
  'LEGACY_ENROLLMENT_COMPLETE',
  'LEGACY_STUDENT_STATUS_TRANSITION',
] as const;

export type LearnerMembershipOperationId =
  (typeof LEARNER_MEMBERSHIP_OPERATION_IDS)[number];

/**
 * FIRST_SCHOOL_PORTAL_V1 enables none of the feature-22 rows (Assumptions;
 * owner decision O-22-2). The set is empty by design: enabling one is a signed
 * release-profile change, never an environment variable or a client flag.
 */
export const ENABLED_LEARNER_MEMBERSHIP_OPERATIONS: ReadonlySet<LearnerMembershipOperationId> =
  new Set<LearnerMembershipOperationId>();

/**
 * FR-006: the offline-capable portion of this feature. Empty: no release
 * profile names one, so no operation here is a sync/offline operation record
 * and nothing may be queued, cached or replayed for it. A lost response is
 * retried online under the same intent.
 */
export const OFFLINE_CAPABLE_LEARNER_MEMBERSHIP_OPERATIONS: ReadonlySet<LearnerMembershipOperationId> =
  new Set<LearnerMembershipOperationId>();

/** Tables owned by this feature; none may enter a sync or offline-pack allowlist. */
export const LEARNER_MEMBERSHIP_TABLES = [
  'learner_memberships',
  'progression_policy_versions',
  'progression_decisions',
  'progression_decision_corrections',
  'progression_reentries',
  'progression_batches',
  'progression_batch_items',
  'transfer_sagas',
  'transfer_stages',
  'handover_packets',
  'transfer_in_records',
] as const;

/**
 * Effect cardinality declared for a route (FR-003). `ZERO_OR_ONE`: one intent
 * produces at most one durable effect; a retry with the same intent_id and
 * Idempotency-Key reproduces that effect and never adds another. `NONE`: a
 * read.
 */
export type LearnerMembershipEffectCardinality = 'NONE' | 'ZERO_OR_ONE';

export interface LearnerMembershipOperationContract {
  /** Durable idempotency contract of the operation. */
  effect: LearnerMembershipEffectCardinality;
  /** Capabilities any one of which the caller must hold in the school leaf. */
  capabilities: readonly LearnerMembershipCapability[];
}

const effectful = (
  ...capabilities: LearnerMembershipCapability[]
): LearnerMembershipOperationContract => ({
  effect: 'ZERO_OR_ONE',
  capabilities,
});
const read = (
  capabilities: readonly LearnerMembershipCapability[],
): LearnerMembershipOperationContract => ({ effect: 'NONE', capabilities });

/**
 * The feature's operation catalogue: one entry per operation id, naming its
 * idempotency contract and its capability predicate (Data Ownership &
 * Isolation). It is the single source the route decorator, the Swagger
 * extensions and the contract specs read (FR-008). A legacy operation carries
 * no capability: nothing in this feature grants it.
 */
export const LEARNER_MEMBERSHIP_OPERATION_CATALOGUE: Readonly<
  Record<LearnerMembershipOperationId, LearnerMembershipOperationContract>
> = {
  PROGRESSION_DECISION_RECORD: effectful(
    'progression.promote',
    'progression.repeat',
    'progression.graduate',
  ),
  PROGRESSION_DECISION_CORRECT: effectful(
    'progression.correct',
    'progression.appeal.review',
  ),
  PROGRESSION_DECISION_LIST: read(PROGRESSION_READ_CAPABILITIES),
  PROGRESSION_HISTORY_READ: read(PROGRESSION_READ_CAPABILITIES),
  PROGRESSION_REENTRY_RECORD: effectful('progression.reenter'),
  PROGRESSION_BATCH_CREATE: effectful('progression.batch.apply'),
  PROGRESSION_BATCH_READ: read(['progression.batch.apply']),
  PROGRESSION_BATCH_LIST: read(['progression.batch.apply']),
  PROGRESSION_BATCH_RESUME: effectful('progression.batch.apply'),
  TRANSFER_OPEN: effectful('transfer.out.issue', 'transfer.in.admit'),
  TRANSFER_SOURCE_DECISION: effectful(
    'transfer.out.issue',
    'transfer.in.admit',
  ),
  TRANSFER_DESTINATION_DECISION: effectful(
    'transfer.out.issue',
    'transfer.in.admit',
  ),
  TRANSFER_HANDOVER: effectful('transfer.out.issue', 'transfer.in.admit'),
  TRANSFER_ADMIT: effectful('transfer.in.admit'),
  TRANSFER_EXPORT: effectful('transfer.out.issue'),
  TRANSFER_COMPENSATE: effectful('transfer.out.issue', 'transfer.in.admit'),
  TRANSFER_LIST: read(TRANSFER_READ_CAPABILITIES),
  TRANSFER_READ: read(TRANSFER_READ_CAPABILITIES),
  // No capability: the service checks the school-named approver grant for
  // approval, and that or the school-issued operation grant to draft and read.
  PROGRESSION_POLICY_DRAFT: effectful(),
  PROGRESSION_POLICY_APPROVE: effectful(),
  PROGRESSION_POLICY_LIST: read([]),
  PROGRESSION_POLICY_READ: read([]),
  PROGRESSION_POLICY_REFERENCE_ADD: effectful(),
  PROGRESSION_POLICY_REFERENCE_LIST: read([]),
  LEGACY_ENROLLMENT_PROMOTE: effectful(),
  LEGACY_ENROLLMENT_BATCH_PROMOTE: effectful(),
  LEGACY_ENROLLMENT_TRANSFER: effectful(),
  LEGACY_ENROLLMENT_COMPLETE: effectful(),
  LEGACY_STUDENT_STATUS_TRANSITION: effectful(),
};

export const LEARNER_MEMBERSHIP_ENABLED_OPERATIONS = Symbol(
  'LEARNER_MEMBERSHIP_ENABLED_OPERATIONS',
);
export const LEARNER_MEMBERSHIP_OPERATION_KEY =
  'brightpath:learner-membership-operation';

export const LearnerMembershipOperation = (
  operation: LearnerMembershipOperationId,
) => SetMetadata(LEARNER_MEMBERSHIP_OPERATION_KEY, operation);

export const InjectLearnerMembershipEnabledOperations = () =>
  Inject(LEARNER_MEMBERSHIP_ENABLED_OPERATIONS);

/** The metadata key matches the one the operation-catalogue generator reads. */
export const LEARNER_MEMBERSHIP_EFFECT_CARDINALITY_KEY =
  'brightpath:effect-cardinality';

export const LearnerMembershipEffect = (
  value: LearnerMembershipEffectCardinality,
) => SetMetadata(LEARNER_MEMBERSHIP_EFFECT_CARDINALITY_KEY, value);

// ------------------------------------------------- FR-008 global applicability

/** Global acceptance criteria BP-GLOBAL-AC-001..013 (register columns). */
export const GLOBAL_ACCEPTANCE_CRITERIA = [
  '001',
  '002',
  '003',
  '004',
  '005',
  '006',
  '007',
  '008',
  '009',
  '010',
  '011',
  '012',
  '013',
] as const;
export type GlobalAcceptanceCriterion =
  (typeof GLOBAL_ACCEPTANCE_CRITERIA)[number];
export type GlobalApplicability = 'APPLIES' | 'PENDING';

export const LEARNER_MEMBERSHIP_REQUIREMENT_ROWS = [
  'BP-BLUEPRINT-0211-001',
  'BP-PROGRESSION-GRADUATE-001',
  'BP-PROGRESSION-PROMOTE-001',
  'BP-PROGRESSION-REENTER-001',
  'BP-PROGRESSION-REPEAT-001',
  'BP-TRANSFER-EXTERNAL-IN-001',
  'BP-TRANSFER-EXTERNAL-OUT-001',
] as const;
export type LearnerMembershipRequirementRow =
  (typeof LEARNER_MEMBERSHIP_REQUIREMENT_ROWS)[number];

function applicability(
  applies: readonly GlobalAcceptanceCriterion[],
): Readonly<Record<GlobalAcceptanceCriterion, GlobalApplicability>> {
  return Object.fromEntries(
    GLOBAL_ACCEPTANCE_CRITERIA.map((c) => [
      c,
      applies.includes(c) ? 'APPLIES' : 'PENDING',
    ]),
  ) as Record<GlobalAcceptanceCriterion, GlobalApplicability>;
}

const ATOMIC_APPLIES: GlobalAcceptanceCriterion[] = [
  '001',
  '002',
  '003',
  '004',
  '007',
  '008',
  '009',
  '010',
  '011',
  '012',
  '013',
];

/**
 * Exactly one applicability cell per global criterion and requirement row
 * (BP-GLOBAL-AC-013), copied from the spec's register table; the profile is the
 * register profile of the row. A PENDING cell is an open owner/reviewer
 * disposition: it blocks activation and is never read as satisfied.
 */
export const LEARNER_MEMBERSHIP_GLOBAL_APPLICABILITY: Readonly<
  Record<
    LearnerMembershipRequirementRow,
    {
      profile: string;
      cells: Readonly<Record<GlobalAcceptanceCriterion, GlobalApplicability>>;
    }
  >
> = {
  'BP-BLUEPRINT-0211-001': {
    profile: 'FULL_SCOPE_PROPOSAL_UNAPPROVED',
    cells: applicability(['013']),
  },
  'BP-PROGRESSION-GRADUATE-001': {
    profile: 'PILOT_TEMPLATE_UNAPPROVED',
    cells: applicability(ATOMIC_APPLIES),
  },
  'BP-PROGRESSION-PROMOTE-001': {
    profile: 'PILOT_TEMPLATE_UNAPPROVED',
    cells: applicability(ATOMIC_APPLIES),
  },
  'BP-PROGRESSION-REENTER-001': {
    profile: 'PILOT_TEMPLATE_UNAPPROVED',
    cells: applicability(ATOMIC_APPLIES),
  },
  'BP-PROGRESSION-REPEAT-001': {
    profile: 'PILOT_TEMPLATE_UNAPPROVED',
    cells: applicability(ATOMIC_APPLIES),
  },
  'BP-TRANSFER-EXTERNAL-IN-001': {
    profile: 'PILOT_TEMPLATE_UNAPPROVED',
    cells: applicability(ATOMIC_APPLIES),
  },
  'BP-TRANSFER-EXTERNAL-OUT-001': {
    profile: 'PILOT_TEMPLATE_UNAPPROVED',
    cells: applicability(ATOMIC_APPLIES),
  },
};

const DECISION_ROWS: LearnerMembershipRequirementRow[] = [
  'BP-PROGRESSION-PROMOTE-001',
  'BP-PROGRESSION-REPEAT-001',
  'BP-PROGRESSION-GRADUATE-001',
];
const TRANSFER_ROWS: LearnerMembershipRequirementRow[] = [
  'BP-TRANSFER-EXTERNAL-IN-001',
  'BP-TRANSFER-EXTERNAL-OUT-001',
];

/**
 * The requirement rows whose success path each operation serves. A legacy
 * operation serves no row of this feature, so it is never admissible here.
 */
export const LEARNER_MEMBERSHIP_OPERATION_ROWS: Readonly<
  Record<
    LearnerMembershipOperationId,
    readonly LearnerMembershipRequirementRow[]
  >
> = {
  PROGRESSION_DECISION_RECORD: DECISION_ROWS,
  PROGRESSION_DECISION_CORRECT: DECISION_ROWS,
  PROGRESSION_DECISION_LIST: DECISION_ROWS,
  PROGRESSION_HISTORY_READ: [...DECISION_ROWS, 'BP-PROGRESSION-REENTER-001'],
  PROGRESSION_REENTRY_RECORD: ['BP-PROGRESSION-REENTER-001'],
  PROGRESSION_BATCH_CREATE: ['BP-BLUEPRINT-0211-001'],
  PROGRESSION_BATCH_READ: ['BP-BLUEPRINT-0211-001'],
  PROGRESSION_BATCH_LIST: ['BP-BLUEPRINT-0211-001'],
  PROGRESSION_BATCH_RESUME: ['BP-BLUEPRINT-0211-001'],
  TRANSFER_OPEN: TRANSFER_ROWS,
  TRANSFER_SOURCE_DECISION: TRANSFER_ROWS,
  TRANSFER_DESTINATION_DECISION: TRANSFER_ROWS,
  TRANSFER_HANDOVER: TRANSFER_ROWS,
  TRANSFER_ADMIT: ['BP-TRANSFER-EXTERNAL-IN-001'],
  TRANSFER_EXPORT: ['BP-TRANSFER-EXTERNAL-OUT-001'],
  TRANSFER_COMPENSATE: TRANSFER_ROWS,
  TRANSFER_LIST: TRANSFER_ROWS,
  TRANSFER_READ: TRANSFER_ROWS,
  // No register row describes publishing a progression policy: not activatable.
  PROGRESSION_POLICY_DRAFT: [],
  PROGRESSION_POLICY_APPROVE: [],
  PROGRESSION_POLICY_LIST: [],
  PROGRESSION_POLICY_READ: [],
  PROGRESSION_POLICY_REFERENCE_ADD: [],
  PROGRESSION_POLICY_REFERENCE_LIST: [],
  LEGACY_ENROLLMENT_PROMOTE: [],
  LEGACY_ENROLLMENT_BATCH_PROMOTE: [],
  LEGACY_ENROLLMENT_TRANSFER: [],
  LEGACY_ENROLLMENT_COMPLETE: [],
  LEGACY_STUDENT_STATUS_TRANSITION: [],
};

/** PENDING cells (as `row:criterion`) that block activating `operation`. */
export function activationBlockers(
  operation: LearnerMembershipOperationId,
): string[] {
  const rows = LEARNER_MEMBERSHIP_OPERATION_ROWS[operation];
  if (rows.length === 0) return [`${operation}:no-owned-requirement`];
  return rows.flatMap((row) =>
    GLOBAL_ACCEPTANCE_CRITERIA.filter(
      (c) =>
        LEARNER_MEMBERSHIP_GLOBAL_APPLICABILITY[row].cells[c] === 'PENDING',
    ).map((c) => `${row}:BP-GLOBAL-AC-${c}`),
  );
}

/**
 * Builds the admitted-operation set the module provides. An operation listed by
 * a profile while any of its cells is PENDING is a configuration defect: the
 * module refuses to start rather than admit it (FR-008, PENDING blocks
 * activation).
 */
export function admittedLearnerMembershipOperations(
  listed: ReadonlySet<LearnerMembershipOperationId>,
): ReadonlySet<LearnerMembershipOperationId> {
  for (const operation of listed) {
    const blockers = activationBlockers(operation);
    if (blockers.length > 0) {
      throw new Error(
        `learner-membership operation ${operation} is not activatable: ${blockers.join(', ')}`,
      );
    }
  }
  return listed;
}
