import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

/**
 * Append-only correction policy (feature-24 FR-011, BP-PRIVACY-RIGHTS-001,
 * BLUEPRINT 17.12). Immutable money, academic, audit and provider history is
 * never mutated in place: a correction appends a linked fact that names the
 * version it supersedes. Pure and persistence-free; the caller performs the
 * write and the audit fact in the same transaction.
 */

export interface VersionedFact<T> {
  readonly id: string;
  readonly version: number;
  readonly priorVersionId: string | null;
  readonly payload: T;
  readonly reason: string | null;
}

export interface CorrectionInput<T> {
  readonly id: string;
  readonly payload: T;
  readonly reason: string;
}

/**
 * Returns a new history with the correction appended. The input array and its
 * facts are never modified: the original references are kept as they were.
 */
export function appendCorrection<T>(
  history: readonly VersionedFact<T>[],
  correction: CorrectionInput<T>,
): readonly VersionedFact<T>[] {
  if (history.length === 0) {
    throw new NotFoundException('Nothing to correct');
  }
  if (correction.reason.trim().length === 0) {
    throw new UnprocessableEntityException('A correction needs a reason');
  }
  if (history.some((fact) => fact.id === correction.id)) {
    throw new ConflictException('Correction id already recorded');
  }
  const head = history[history.length - 1];
  const appended: VersionedFact<T> = Object.freeze({
    id: correction.id,
    version: head.version + 1,
    priorVersionId: head.id,
    payload: correction.payload,
    reason: correction.reason.trim(),
  });
  return Object.freeze([...history, appended]);
}
