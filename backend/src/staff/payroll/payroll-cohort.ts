import { payrollDigest } from './payroll-digest';

/**
 * Cohort freeze and immutable source snapshot (FR-005, FR-006). A frozen
 * snapshot is never mutated: a changed source opens a new linked version and
 * the old snapshot keeps its exact members and digest.
 */
export const PAYROLL_COHORT_EMPTY = 'payroll.cohort_empty';
export const PAYROLL_COHORT_DUPLICATE = 'payroll.cohort_duplicate';
export const PAYROLL_COHORT_CHANGED = 'payroll.cohort_changed';

export interface PayrollCohortMember {
  employeeId: string;
  employmentVersionId: string;
  compensationVersionId: string;
  payeeAccountId: string;
  inputsDigest: string;
}

export interface PayrollSnapshot {
  readonly runId: string;
  readonly version: number;
  readonly parentRunId: string | null;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly members: readonly PayrollCohortMember[];
  readonly cohortDigest: string;
}

export type PayrollCohortOutcome =
  { ok: true; snapshot: PayrollSnapshot } | { ok: false; code: string };

export function freezeCohort(input: {
  runId: string;
  version: number;
  parentRunId: string | null;
  periodStart: string;
  periodEnd: string;
  members: PayrollCohortMember[];
}): PayrollCohortOutcome {
  if (input.members.length === 0) {
    return { ok: false, code: PAYROLL_COHORT_EMPTY };
  }
  const seen = new Set<string>();
  for (const member of input.members) {
    if (seen.has(member.employeeId)) {
      return { ok: false, code: PAYROLL_COHORT_DUPLICATE };
    }
    seen.add(member.employeeId);
  }
  const members = [...input.members]
    .sort((a, b) => a.employeeId.localeCompare(b.employeeId))
    .map((m) => Object.freeze({ ...m }));
  return {
    ok: true,
    snapshot: Object.freeze({
      runId: input.runId,
      version: input.version,
      parentRunId: input.parentRunId,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      members: Object.freeze(members),
      cohortDigest: payrollDigest(members),
    }),
  };
}

/** Only frozen members may enter a calculation; late hires never do. */
export function isInFrozenCohort(
  snapshot: PayrollSnapshot,
  employeeId: string,
): boolean {
  return snapshot.members.some((m) => m.employeeId === employeeId);
}

export interface PayrollSourceChange {
  changed: boolean;
  added: string[];
  removed: string[];
  modified: string[];
}

/** Compare the frozen snapshot with current source versions (FR-006). */
export function detectSourceChange(
  snapshot: PayrollSnapshot,
  current: PayrollCohortMember[],
): PayrollSourceChange {
  const frozen = new Map(snapshot.members.map((m) => [m.employeeId, m]));
  const now = new Map(current.map((m) => [m.employeeId, m]));
  const added = [...now.keys()].filter((id) => !frozen.has(id)).sort();
  const removed = [...frozen.keys()].filter((id) => !now.has(id)).sort();
  const modified = [...frozen.keys()]
    .filter((id) => {
      const next = now.get(id);
      return (
        next !== undefined &&
        payrollDigest(next) !== payrollDigest(frozen.get(id))
      );
    })
    .sort();
  return {
    changed: added.length + removed.length + modified.length > 0,
    added,
    removed,
    modified,
  };
}

/** Open the next linked version. The frozen predecessor is untouched. */
export function openLinkedVersion(
  snapshot: PayrollSnapshot,
  newRunId: string,
  current: PayrollCohortMember[],
): PayrollCohortOutcome {
  const change = detectSourceChange(snapshot, current);
  if (!change.changed) {
    return { ok: false, code: PAYROLL_COHORT_CHANGED };
  }
  return freezeCohort({
    runId: newRunId,
    version: snapshot.version + 1,
    parentRunId: snapshot.runId,
    periodStart: snapshot.periodStart,
    periodEnd: snapshot.periodEnd,
    members: current,
  });
}
