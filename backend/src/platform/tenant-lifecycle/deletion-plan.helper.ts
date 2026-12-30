import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type {
  DeletionRetentionPolicy,
  LegalHold,
  LegalHoldReading,
} from './deletion-plan.ports';
import {
  DELETION_STORES,
  type DeletionItemOutcome,
  type DeletionPlannedAction,
  type DeletionStore,
  type TenancyLifecycleDeletionPlanResponseDto,
} from './dto/deletion-plan.dto';

/** Explicit bound on plan items (the list is returned whole; <= 100). */
export const DELETION_PLAN_MAX_ITEMS = 100;

/** Sentinel hold reference when the hold register cannot be read. */
export const UNKNOWN_HOLD_REF = 'HOLDS_UNKNOWN';

export interface PlannedItem {
  data_class: string;
  store: DeletionStore;
  planned_action: DeletionPlannedAction;
  outcome: DeletionItemOutcome;
  hold_ref: string | null;
  irreversible_omission: string | null;
}

export function holdFor(
  reading: LegalHoldReading,
  dataClass: string,
  store: DeletionStore,
): string | null {
  if (reading.status === 'unknown') return UNKNOWN_HOLD_REF;
  const match = reading.holds.find(
    (hold: LegalHold) =>
      (hold.data_class === '*' || hold.data_class === dataClass) &&
      (hold.store === '*' || hold.store === store),
  );
  return match ? match.hold_ref : null;
}

/**
 * Pure plan inventory (FR-019). Every store in DELETION_STORES appears at
 * least once. Precedence: a legal hold wins, then immutable history, then the
 * counsel policy action. No policy row: every store is retained and the plan
 * cannot purge (LB-08-RETENTION).
 */
export function computePlanItems(
  policy: DeletionRetentionPolicy | null,
  holds: LegalHoldReading,
): PlannedItem[] {
  const items: PlannedItem[] = [];
  const decide = (
    dataClass: string,
    store: DeletionStore,
    base: DeletionPlannedAction,
    omission: string | null,
  ) => {
    const holdRef = holdFor(holds, dataClass, store);
    const planned: DeletionPlannedAction = holdRef ? 'retain_legal_hold' : base;
    items.push({
      data_class: dataClass,
      store,
      planned_action: planned,
      outcome:
        planned === 'purge'
          ? 'not_started'
          : planned === 'retain_legal_hold'
            ? 'held'
            : 'retained',
      hold_ref: holdRef,
      irreversible_omission: omission,
    });
  };
  const covered = new Set<DeletionStore>();
  for (const cls of policy?.classes ?? []) {
    covered.add(cls.store);
    const base: DeletionPlannedAction = cls.immutable_history
      ? 'retain_immutable_history'
      : cls.action === 'purge'
        ? 'purge'
        : 'retain_policy';
    decide(cls.data_class, cls.store, base, cls.irreversible_omission);
  }
  for (const store of DELETION_STORES) {
    if (!covered.has(store)) {
      decide(
        '*',
        store,
        'retain_no_policy',
        policy ? 'Store not covered by the counsel policy' : null,
      );
    }
  }
  if (items.length > DELETION_PLAN_MAX_ITEMS) {
    throw new DomainException(
      ErrorCode.TENANT_DELETION_POLICY_REQUIRED,
      'The retention policy exceeds the plan bound',
    );
  }
  return items;
}

export function deletionPlanNotFound(): DomainException {
  return new DomainException(
    ErrorCode.TENANT_DELETION_PLAN_NOT_FOUND,
    'Deletion plan not found',
  );
}

export function deletionPolicyRequired(message: string): DomainException {
  return new DomainException(
    ErrorCode.TENANT_DELETION_POLICY_REQUIRED,
    message,
  );
}

export function deletionExecutionDisabled(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not enabled',
  );
}

const PLAN_INCLUDE = {
  items: {
    orderBy: [{ store: 'asc' }, { data_class: 'asc' }],
    take: DELETION_PLAN_MAX_ITEMS,
  },
} satisfies Prisma.tenant_deletion_plansInclude;

export type DeletionPlanWithItems = Prisma.tenant_deletion_plansGetPayload<{
  include: typeof PLAN_INCLUDE;
}>;

export async function readOwnPlan(
  tx: Prisma.TransactionClient,
  tenantId: string,
  planId: string,
): Promise<DeletionPlanWithItems> {
  const plan = await tx.tenant_deletion_plans.findFirst({
    where: { id: planId, tenant_id: tenantId },
    include: PLAN_INCLUDE,
  });
  if (!plan) throw deletionPlanNotFound();
  return plan;
}

export function projectPlan(
  plan: DeletionPlanWithItems,
): TenancyLifecycleDeletionPlanResponseDto {
  return {
    id: plan.id,
    tenant_id: plan.tenant_id,
    jurisdiction: plan.jurisdiction,
    state: plan.state as TenancyLifecycleDeletionPlanResponseDto['state'],
    purge_permitted: plan.purge_permitted,
    policy_ref: plan.policy_ref,
    policy_version: plan.policy_version,
    holds_status: plan.holds_status as 'known' | 'unknown',
    version: plan.version,
    items: plan.items.map((item) => ({
      id: item.id,
      data_class: item.data_class,
      store: item.store as DeletionStore,
      planned_action: item.planned_action as DeletionPlannedAction,
      outcome: item.outcome as DeletionItemOutcome,
      hold_ref: item.hold_ref,
      irreversible_omission: item.irreversible_omission,
      attempts: item.attempts,
    })),
  };
}
