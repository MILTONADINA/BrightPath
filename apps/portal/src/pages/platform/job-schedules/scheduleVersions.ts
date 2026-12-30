/**
 * Pure helpers for the Schedules page: the version diff, the copy of a
 * version's policy fields (New version prefill and Roll back to version N)
 * and timestamp display in the policy timezone with its offset.
 */
import type {
  FairnessRule,
  GapRule,
  MisfireRule,
  OverlapRule,
  RepeatedHourRule,
  SchedulePolicy,
  SchedulePolicyFields,
} from "./jobSchedulesApi";

/** Policy fields compared by the diff panel, in display order. */
export const DIFF_FIELDS = [
  "timezone",
  "calendar_ref",
  "local_times",
  "weekdays",
  "gap_rule",
  "repeated_hour_rule",
  "misfire_rule",
  "misfire_grace_seconds",
  "overlap_rule",
  "max_work",
  "fairness_rule",
  "tenant_share_percent",
  "starvation_bound_seconds",
  "enabled",
  "effective_at",
  "reason",
] as const satisfies readonly (keyof SchedulePolicy)[];

export type DiffField = (typeof DIFF_FIELDS)[number];

export interface DiffRow {
  field: DiffField;
  from: string;
  to: string;
}

export function displayValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (Array.isArray(value)) return value.length ? value.join(", ") : "—";
  return String(value);
}

export function diffVersions(from: SchedulePolicy, to: SchedulePolicy): DiffRow[] {
  return DIFF_FIELDS.flatMap((field) => {
    const a = displayValue(from[field]);
    const b = displayValue(to[field]);
    return a === b ? [] : [{ field, from: a, to: b }];
  });
}

/**
 * Copies a version's policy fields into a create body. The effective instant
 * is never copied (a past instant is refused; the new version applies from
 * now or an operator-chosen future instant). Target queue/job are not in the
 * list response, so the caller must supply them (open question O-95-UI-1).
 */
export function copyPolicyFields(policy: SchedulePolicy): SchedulePolicyFields {
  const fields: SchedulePolicyFields = {
    timezone: policy.timezone,
    local_times: [...policy.local_times],
    weekdays: [...policy.weekdays],
    gap_rule: policy.gap_rule as GapRule,
    repeated_hour_rule: policy.repeated_hour_rule as RepeatedHourRule,
    misfire_rule: policy.misfire_rule as MisfireRule,
    misfire_grace_seconds: policy.misfire_grace_seconds,
    overlap_rule: policy.overlap_rule as OverlapRule,
    max_work: policy.max_work,
    fairness_rule: policy.fairness_rule as FairnessRule,
    enabled: policy.enabled,
  };
  if (policy.calendar_ref) fields.calendar_ref = policy.calendar_ref;
  if (policy.tenant_share_percent !== null) fields.tenant_share_percent = policy.tenant_share_percent;
  if (policy.starvation_bound_seconds !== null) fields.starvation_bound_seconds = policy.starvation_bound_seconds;
  return fields;
}

/** Formats an instant in the policy timezone with its UTC offset. */
export function formatInPolicyZone(iso: string | null, timeZone: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "shortOffset",
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

/** Session-observed version history: policy key -> version -> policy. */
export type VersionHistory = Record<string, Record<number, SchedulePolicy>>;

export function recordVersions(history: VersionHistory, policies: SchedulePolicy[]): VersionHistory {
  if (!policies.length) return history;
  let next: VersionHistory = { ...history };
  for (const p of policies) {
    next = { ...next, [p.policy_key]: { ...(next[p.policy_key] ?? {}), [p.version]: p } };
  }
  return next;
}

export function knownVersions(history: VersionHistory, policyKey: string): SchedulePolicy[] {
  return Object.values(history[policyKey] ?? {}).sort((a, b) => a.version - b.version);
}
