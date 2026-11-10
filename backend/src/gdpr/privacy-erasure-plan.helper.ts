import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';

/**
 * Erasure plan execution policy (feature-24 US-24.4 / FR-014, BP-RIGHTS-ERASE-001).
 * One work item per copy of the subject's data. A held item is never executed,
 * a completed item is never repeated, and a case is complete only when every
 * item is terminal (completed, or lawfully excepted with a ground). Pure and
 * persistence-free; the executor performs the writes.
 */

export const ERASURE_COPY_KINDS = [
  'primary',
  'search',
  'cache',
  'device',
  'provider',
  'backup',
  'tombstone',
] as const;
export type ErasureCopyKind = (typeof ERASURE_COPY_KINDS)[number];

export type ErasureItemState =
  'pending' | 'completed' | 'failed' | 'lawfully_excepted';

export interface ErasureCopy {
  readonly copyKind: ErasureCopyKind;
  readonly copyRef: string;
}

export interface ErasureWorkItem extends ErasureCopy {
  readonly id: string;
  readonly state: ErasureItemState;
  readonly holdRef: string | null;
  readonly exceptionGround: string | null;
  readonly attempts: number;
}

export type ExecutionDecision = 'EXECUTE' | 'SKIP_TERMINAL' | 'HELD';

const TERMINAL: ReadonlySet<ErasureItemState> = new Set([
  'completed',
  'lawfully_excepted',
]);

/** One pending work item per copy. A duplicate copy in the inventory is refused. */
export function buildErasurePlan(
  copies: readonly ErasureCopy[],
): readonly ErasureWorkItem[] {
  const seen = new Set<string>();
  return copies.map((copy, index) => {
    const key = `${copy.copyKind}:${copy.copyRef}`;
    if (seen.has(key)) {
      throw new UnprocessableEntityException(
        'Duplicate copy in erasure inventory',
      );
    }
    seen.add(key);
    return Object.freeze({
      id: `item-${index + 1}`,
      copyKind: copy.copyKind,
      copyRef: copy.copyRef,
      state: 'pending' as const,
      holdRef: null,
      exceptionGround: null,
      attempts: 0,
    });
  });
}

/** A held item is never executed; a terminal item is never repeated. */
export function decideExecution(item: ErasureWorkItem): ExecutionDecision {
  if (TERMINAL.has(item.state)) return 'SKIP_TERMINAL';
  if (item.holdRef !== null) return 'HELD';
  return 'EXECUTE';
}

/** Records the outcome of an executed item. Refused unless the item may run. */
export function recordOutcome(
  item: ErasureWorkItem,
  outcome: 'completed' | 'failed',
): ErasureWorkItem {
  const decision = decideExecution(item);
  if (decision !== 'EXECUTE') {
    throw new ConflictException(`Work item cannot execute: ${decision}`);
  }
  return Object.freeze({
    ...item,
    state: outcome,
    attempts: item.attempts + 1,
  });
}

/** Applies a legal hold. A hold never changes a terminal item. */
export function applyHold(
  item: ErasureWorkItem,
  holdRef: string,
): ErasureWorkItem {
  if (holdRef.trim().length === 0) {
    throw new UnprocessableEntityException('A legal hold needs a reference');
  }
  if (TERMINAL.has(item.state)) return item;
  return Object.freeze({ ...item, holdRef });
}

/** Lawful exception: requires a ground. A completed item is never excepted. */
export function exceptItem(
  item: ErasureWorkItem,
  ground: string,
): ErasureWorkItem {
  if (ground.trim().length === 0) {
    throw new UnprocessableEntityException('A lawful exception needs a ground');
  }
  if (item.state === 'completed') {
    throw new ConflictException('Completed item cannot be excepted');
  }
  return Object.freeze({
    ...item,
    state: 'lawfully_excepted',
    exceptionGround: ground,
  });
}

export interface ErasureCaseStatus {
  readonly status: 'COMPLETE' | 'IN_PROGRESS';
  readonly open: number;
  readonly failed: number;
}

/** COMPLETE only when the inventory is non-empty and every item is terminal. */
export function caseStatus(
  items: readonly ErasureWorkItem[],
): ErasureCaseStatus {
  const open = items.filter((item) => !TERMINAL.has(item.state)).length;
  const failed = items.filter((item) => item.state === 'failed').length;
  const complete = items.length > 0 && open === 0;
  return Object.freeze({
    status: complete ? 'COMPLETE' : 'IN_PROGRESS',
    open,
    failed,
  });
}
