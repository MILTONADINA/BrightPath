import { type TertiaryLatePolicy } from '../common/graph-tertiary-attendance-decisions-policy-helper';

export const LATE_SELECT = {
  id: true,
  policy_version_id: true,
  version_no: true,
  status: true,
  grace_interval_minutes: true,
  late_state_meaning: true,
  aggregate_consequence: true,
  supersedes_id: true,
} as const;

export type LateRow = {
  id: string;
  policy_version_id: string;
  version_no: number;
  status: string;
  grace_interval_minutes: number | null;
  late_state_meaning: string | null;
  aggregate_consequence: string | null;
  supersedes_id: string | null;
};

/** The effective late policy of a row, or null: an absent or REMOVED row means none. */
export function effectiveLatePolicy(
  row: LateRow | null,
): TertiaryLatePolicy | null {
  if (
    !row ||
    row.status !== 'ACTIVE' ||
    row.grace_interval_minutes === null ||
    row.late_state_meaning === null
  ) {
    return null;
  }
  return {
    graceIntervalMinutes: row.grace_interval_minutes,
    lateStateMeaning: row.late_state_meaning,
  };
}

export function toView(sessionPolicyId: string, row: LateRow | null) {
  const policy = effectiveLatePolicy(row);
  return {
    session_policy_id: sessionPolicyId,
    version_no: row?.version_no ?? 0,
    late_semantics_active: policy !== null,
    grace_interval_minutes: policy?.graceIntervalMinutes ?? null,
    late_state_meaning: policy?.lateStateMeaning ?? null,
    aggregate_consequence: policy ? (row?.aggregate_consequence ?? null) : null,
    supersedes_id: row?.supersedes_id ?? null,
  };
}
