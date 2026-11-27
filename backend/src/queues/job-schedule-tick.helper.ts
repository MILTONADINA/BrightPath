import {
  decideDueFires,
  logicalFiresBetween,
  type FireVerdict,
  type GapRule,
  type LogicalFire,
  type MisfireRule,
  type OverlapRule,
  type RepeatedHourRule,
} from '../common/graph-workflow-files-offline-jobs-policy-helper';

/** Global scope key (FR-008 coalesce(scope_tenant_id, zero-uuid)). */
export const GLOBAL_SCOPE_KEY = '00000000-0000-0000-0000-000000000000';

export interface TickPolicyVersion {
  id: string;
  policy_key: string;
  version: number;
  timezone: string;
  local_times: string[];
  weekdays: number[];
  gap_rule: string;
  repeated_hour_rule: string;
  misfire_rule: string;
  misfire_grace_seconds: number;
  overlap_rule: string;
  enabled: boolean;
  effective_at: Date;
  target_queue: string | null;
  target_job_name: string | null;
}

export interface PlannedFire {
  version: TickPolicyVersion;
  fire: LogicalFire;
  verdict: FireVerdict;
}

/**
 * FR-008 / FR-010: split the window [from, to] into the segments where each
 * version was effective, compute that version's logical fires with ITS rule
 * (timezone, DST gap/repeat, calendar) and decide each fire with ITS misfire,
 * overlap and enabled flags. A fire therefore belongs to exactly one version,
 * and a later version never rewrites an earlier fire.
 */
export function planFires(input: {
  versions: readonly TickPolicyVersion[];
  from: Date;
  to: Date;
  runInFlight: boolean;
  maxFires: number;
}): PlannedFire[] {
  const ordered = [...input.versions].sort((a, b) => a.version - b.version);
  const out: PlannedFire[] = [];
  let inFlight = input.runInFlight;
  for (let i = 0; i < ordered.length && out.length < input.maxFires; i++) {
    const v = ordered[i];
    const next = ordered
      .slice(i + 1)
      .find((n) => n.effective_at.getTime() > v.effective_at.getTime());
    const segFrom = new Date(
      Math.max(input.from.getTime(), v.effective_at.getTime()),
    );
    const segTo = new Date(
      Math.min(
        input.to.getTime(),
        next ? next.effective_at.getTime() - 1 : input.to.getTime(),
      ),
    );
    if (segFrom.getTime() > segTo.getTime()) continue;
    // A version superseded at the same instant by a later version never fires.
    if (
      ordered
        .slice(i + 1)
        .some((n) => n.effective_at.getTime() <= v.effective_at.getTime())
    )
      continue;
    const fires = logicalFiresBetween(
      {
        timezone: v.timezone,
        local_times: v.local_times,
        weekdays: v.weekdays,
        gap_rule: v.gap_rule as GapRule,
        repeated_hour_rule: v.repeated_hour_rule as RepeatedHourRule,
      },
      segFrom,
      segTo,
      input.maxFires - out.length,
    );
    const decided = decideDueFires({
      fires,
      now: input.to,
      misfire_rule: v.misfire_rule as MisfireRule,
      misfire_grace_seconds: v.misfire_grace_seconds,
      overlap_rule: v.overlap_rule as OverlapRule,
      run_in_flight: inFlight,
      enabled: v.enabled,
    });
    for (const d of decided) {
      if (d.verdict.action === 'run') inFlight = true;
      out.push({ version: v, fire: d.fire, verdict: d.verdict });
    }
  }
  return out;
}

export function dedupeKeyFor(p: PlannedFire): string {
  return `schedule:${p.version.policy_key}:${p.version.version}:${p.fire.nominal_at.toISOString()}`;
}
