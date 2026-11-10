import { ConductGateError } from './conduct-errors';

/**
 * FR-014 (BP-BLUEPRINT-0743-RETENTION-001) / US-60.8. One exact reviewed plan
 * runs across every copy. A legal hold prevents destruction, sealing denies
 * ordinary access without pretending deletion, and each copy ends in a
 * completed or explicit-exception state. No legal period is invented: the plan
 * must cite its own legal basis, and aggregates are suppressed below a threshold
 * the policy supplies.
 */
export type RetentionCopy = 'evidence' | 'projection' | 'export' | 'backup';

export interface RetentionStep {
  copy: RetentionCopy;
  action: 'purge' | 'retain' | 'seal';
  itemId: string;
}

export interface RetentionPlan {
  id: string;
  approvedBy: string;
  legalBasisRef: string;
  steps: readonly RetentionStep[];
}

export type CopyState =
  | 'purged'
  | 'retained_held'
  | 'retained'
  | 'sealed'
  | 'exception_backup_pending';

export interface CopyOutcome {
  copy: RetentionCopy;
  itemId: string;
  state: CopyState;
  ordinaryReadAllowed: boolean;
}

export function assertPlanReviewed(plan: RetentionPlan): void {
  if (plan.approvedBy.trim() === '' || plan.legalBasisRef.trim() === '') {
    throw new ConductGateError(
      'POLICY_MISSING',
      'A retention plan needs an approver and a cited legal basis',
    );
  }
  if (plan.steps.length === 0) {
    throw new ConductGateError(
      'POLICY_MISSING',
      'A retention plan has no steps',
    );
  }
}

/** Execute the plan against the holds. A held item is never destroyed. */
export function executeRetentionPlan(
  plan: RetentionPlan,
  legalHoldItemIds: ReadonlySet<string>,
): CopyOutcome[] {
  assertPlanReviewed(plan);
  return plan.steps.map((step) => {
    const held = legalHoldItemIds.has(step.itemId);
    if (step.action === 'seal') {
      return {
        copy: step.copy,
        itemId: step.itemId,
        state: 'sealed',
        ordinaryReadAllowed: false,
      };
    }
    if (step.action === 'purge' && held) {
      return {
        copy: step.copy,
        itemId: step.itemId,
        state: 'retained_held',
        ordinaryReadAllowed: true,
      };
    }
    if (step.action === 'purge') {
      const state: CopyState =
        step.copy === 'backup' ? 'exception_backup_pending' : 'purged';
      return {
        copy: step.copy,
        itemId: step.itemId,
        state,
        ordinaryReadAllowed: false,
      };
    }
    return {
      copy: step.copy,
      itemId: step.itemId,
      state: 'retained',
      ordinaryReadAllowed: true,
    };
  });
}

/** Refuse a purge that a legal hold blocks, rather than silently skipping it. */
export function assertNotHeld(
  itemId: string,
  legalHoldItemIds: ReadonlySet<string>,
): void {
  if (legalHoldItemIds.has(itemId)) {
    throw new ConductGateError(
      'RETENTION_HELD',
      'A legal hold prevents destruction',
    );
  }
}

/**
 * Suppress aggregate cells below the policy threshold (no default). Cells that
 * would identify a learner are withheld so differencing yields nothing.
 */
export function suppressSmallCells(
  cells: readonly { label: string; count: number }[],
  minCellSize: number | undefined,
): { label: string; count: number | null }[] {
  if (
    minCellSize === undefined ||
    !Number.isInteger(minCellSize) ||
    minCellSize < 1
  ) {
    throw new ConductGateError(
      'POLICY_MISSING',
      'An aggregate threshold must be supplied by the conduct policy',
    );
  }
  const small = cells.filter((c) => c.count < minCellSize);
  // Complementary suppression: one small cell alone reveals its value by
  // subtraction, so the smallest surviving cell is withheld too.
  const survivors = cells
    .filter((c) => c.count >= minCellSize)
    .sort((a, b) => a.count - b.count);
  const complement =
    small.length === 1 && survivors.length > 0 ? survivors[0] : null;
  return cells.map((c) => ({
    label: c.label,
    count:
      c.count < minCellSize ||
      (complement !== null && c.label === complement.label)
        ? null
        : c.count,
  }));
}
