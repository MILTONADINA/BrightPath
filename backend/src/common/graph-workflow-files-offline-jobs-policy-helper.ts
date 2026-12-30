/**
 * BPB-WORKFLOW-FILES-OFFLINE-JOBS D2 - pure policy for durable jobs, CAS leases
 * and versioned schedules (features/feature-95-workflow-files-offline-jobs.md).
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`).
 * Services in backend/src/queues gather the facts with tenant/school-scoped
 * queries and ask this module for the verdict. It enables no route by itself.
 *
 * No schedule value (clock time, interval, window, budget, retention period)
 * is defined here: every such value arrives from a versioned policy row
 * (FR-007, LB-08-RETENTION), so the code carries no universal clock time.
 */

// ------------------------------------------------------------------ statuses

export const JOB_STATUSES = [
  'pending',
  'processing',
  'dispatching',
  'completed',
  'failed',
  'blocked',
  'cancelled',
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/** Terminal statuses eligible for retention purge (FR-012). */
export const PURGEABLE_JOB_STATUSES = [
  'completed',
  'failed',
  'blocked',
  'cancelled',
] as const;

export type EffectState =
  'none' | 'dispatched' | 'indeterminate' | 'reconciled';

// --------------------------------------------------------------------- lease

export interface LeaseSnapshot {
  status: string;
  lease_token: string | null;
  lease_expires_at: Date | null;
}

/** FR-002: only the current, unexpired lease holder may act on a job. */
export function isLeaseHeld(
  row: LeaseSnapshot,
  token: string,
  now: Date,
): boolean {
  return (
    (row.status === 'processing' || row.status === 'dispatching') &&
    row.lease_token !== null &&
    row.lease_token === token &&
    row.lease_expires_at !== null &&
    row.lease_expires_at.getTime() > now.getTime()
  );
}

export type ReclaimVerdict = 'requeue' | 'fail' | 'cancel' | 'reconcile';

/**
 * FR-003: decide what happens to a job whose lease expired. The lost attempt
 * is counted (`attemptsAfter`); an exhausted job fails; a job whose schedule
 * was disabled is cancelled (never re-queued); a job that may already have
 * produced its external effect is handed to reconciliation, never re-run.
 */
export function reclaimVerdict(input: {
  attempts: number;
  max_attempts: number;
  status: string;
  schedule_disabled: boolean;
}): { verdict: ReclaimVerdict; attemptsAfter: number } {
  const attemptsAfter = input.attempts + 1;
  if (input.status === 'dispatching') {
    return { verdict: 'reconcile', attemptsAfter };
  }
  if (input.schedule_disabled) return { verdict: 'cancel', attemptsAfter };
  if (attemptsAfter >= input.max_attempts) {
    return { verdict: 'fail', attemptsAfter };
  }
  return { verdict: 'requeue', attemptsAfter };
}

// ---------------------------------------------------------------- gate (FR-004)

export type GateName = 'profile' | 'authorization' | 'entitlement' | 'provider';

export interface GateFacts {
  profileAdmitted: boolean;
  /** Tenant/school scope still resolves and any enqueuing actor still holds authority. */
  authorityCurrent: boolean;
  entitlementOpen: boolean;
  providerAdmitted: boolean;
}

export type GateDecision =
  { open: true } | { open: false; gate: GateName; reasonClass: string };

/** First closed gate wins, in a fixed order so the reason is deterministic. */
export function decideGate(facts: GateFacts): GateDecision {
  if (!facts.profileAdmitted) {
    return {
      open: false,
      gate: 'profile',
      reasonClass: 'operation_not_admitted',
    };
  }
  if (!facts.authorityCurrent) {
    return {
      open: false,
      gate: 'authorization',
      reasonClass: 'authority_revoked',
    };
  }
  if (!facts.entitlementOpen) {
    return {
      open: false,
      gate: 'entitlement',
      reasonClass: 'entitlement_lapsed',
    };
  }
  if (!facts.providerAdmitted) {
    return {
      open: false,
      gate: 'provider',
      reasonClass: 'provider_not_admitted',
    };
  }
  return { open: true };
}

// ------------------------------------------------------------- fairness (FR-009)

export interface FairCandidate {
  id: string;
  tenant_id: string | null;
}

/** Per-tenant cap: share of the run's max work, at least one item. */
export function tenantShareCap(maxWork: number, sharePercent: number): number {
  const bounded = Math.min(Math.max(sharePercent, 1), 100);
  return Math.max(1, Math.floor((maxWork * bounded) / 100));
}

/**
 * Select at most `maxWork` candidates (already ordered oldest-first) so that no
 * tenant exceeds its declared share. Global (null-tenant) work is its own bucket.
 */
export function allocateFairShare<T extends FairCandidate>(
  candidates: readonly T[],
  maxWork: number,
  sharePercent: number,
): T[] {
  const cap = tenantShareCap(maxWork, sharePercent);
  const used = new Map<string, number>();
  const picked: T[] = [];
  for (const c of candidates) {
    if (picked.length >= maxWork) break;
    const key = c.tenant_id ?? '__global__';
    const n = used.get(key) ?? 0;
    if (n >= cap) continue;
    used.set(key, n + 1);
    picked.push(c);
  }
  return picked;
}

/** FR-009 alert: the oldest waiting job exceeds the declared starvation bound. */
export function isStarved(
  oldestRunAfter: Date | null,
  starvationBoundSeconds: number,
  now: Date,
): boolean {
  if (!oldestRunAfter) return false;
  return (
    now.getTime() - oldestRunAfter.getTime() > starvationBoundSeconds * 1000
  );
}

// ------------------------------------------------------------- retention (FR-012)

export interface RetentionRule {
  completed_retention_days: number;
  terminal_retention_days: number;
}

/** Cutoff instants; callers refuse to purge when no versioned rule exists. */
export function retentionCutoffs(
  rule: RetentionRule,
  now: Date,
): { completedBefore: Date; terminalBefore: Date } {
  const day = 86_400_000;
  return {
    completedBefore: new Date(
      now.getTime() - rule.completed_retention_days * day,
    ),
    terminalBefore: new Date(
      now.getTime() - rule.terminal_retention_days * day,
    ),
  };
}

export function isPurgeable(
  row: { status: string; effect_state: string | null; updated_at: Date | null },
  rule: RetentionRule,
  now: Date,
): boolean {
  if (!(PURGEABLE_JOB_STATUSES as readonly string[]).includes(row.status)) {
    return false;
  }
  if (
    row.effect_state === 'indeterminate' ||
    row.effect_state === 'dispatched'
  ) {
    return false;
  }
  if (!row.updated_at) return false;
  const { completedBefore, terminalBefore } = retentionCutoffs(rule, now);
  const cutoff = row.status === 'completed' ? completedBefore : terminalBefore;
  return row.updated_at.getTime() < cutoff.getTime();
}

// ------------------------------------------------------- timezone (FR-007/FR-008)

export function isValidIanaTimezone(zone: string): boolean {
  if (!zone || zone.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

interface WallClock {
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
}

function wallClockAt(instant: number, zone: string): WallClock {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(instant));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return {
    y: get('year'),
    mo: get('month'),
    d: get('day'),
    h: get('hour'),
    mi: get('minute'),
  };
}

function offsetMsAt(instant: number, zone: string): number {
  const w = wallClockAt(instant, zone);
  const asUtc = Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi);
  return asUtc - Math.floor(instant / 60_000) * 60_000;
}

/** Every UTC instant at which `zone` shows the wall time (0 = gap, 2 = overlap). */
export function wallTimeInstants(local: WallClock, zone: string): Date[] {
  const naive = Date.UTC(local.y, local.mo - 1, local.d, local.h, local.mi);
  const offsets = new Set([
    offsetMsAt(naive - 86_400_000, zone),
    offsetMsAt(naive, zone),
    offsetMsAt(naive + 86_400_000, zone),
  ]);
  const out: number[] = [];
  for (const off of offsets) {
    const candidate = naive - off;
    const w = wallClockAt(candidate, zone);
    if (
      w.y === local.y &&
      w.mo === local.mo &&
      w.d === local.d &&
      w.h === local.h &&
      w.mi === local.mi
    ) {
      if (!out.includes(candidate)) out.push(candidate);
    }
  }
  return out.sort((a, b) => a - b).map((t) => new Date(t));
}

export type GapRule = 'shift_forward' | 'skip';
export type RepeatedHourRule = 'first' | 'second';

export type FireResolution =
  | { kind: 'fire'; at: Date }
  | { kind: 'skip'; reason: 'nonexistent_local_time' };

/**
 * FR-008: resolve one local fire time to exactly one instant (or a recorded
 * skip). A repeated (fall-back) local time maps to ONE instant under the
 * declared rule, so the logical fire key can never produce two runs.
 */
export function resolveLocalFire(
  local: WallClock,
  zone: string,
  gapRule: GapRule,
  repeatedRule: RepeatedHourRule,
): FireResolution {
  const instants = wallTimeInstants(local, zone);
  if (instants.length === 1) return { kind: 'fire', at: instants[0] };
  if (instants.length > 1) {
    return {
      kind: 'fire',
      at:
        repeatedRule === 'first' ? instants[0] : instants[instants.length - 1],
    };
  }
  if (gapRule === 'skip')
    return { kind: 'skip', reason: 'nonexistent_local_time' };
  // Shift forward by the gap: apply the pre-transition offset.
  const naive = Date.UTC(local.y, local.mo - 1, local.d, local.h, local.mi);
  return {
    kind: 'fire',
    at: new Date(naive - offsetMsAt(naive - 86_400_000, zone)),
  };
}

export interface RecurrenceRule {
  timezone: string;
  /** Local wall times "HH:MM" declared by the policy row (never by code). */
  local_times: readonly string[];
  /** ISO weekdays 1 (Mon) .. 7 (Sun); empty = every day. */
  weekdays: readonly number[];
  gap_rule: GapRule;
  repeated_hour_rule: RepeatedHourRule;
}

export interface LogicalFire {
  /** Unique logical key component (local date + wall time), DST-stable. */
  local_key: string;
  /** Instant used for ordering and due checks (shift-forward instant for a gap). */
  nominal_at: Date;
  resolution: FireResolution;
}

/** Logical fires whose local date lies within [from, to] (both inclusive, local). */
export function logicalFiresBetween(
  rule: RecurrenceRule,
  from: Date,
  to: Date,
  maxFires = 500,
): LogicalFire[] {
  const out: LogicalFire[] = [];
  const start = wallClockAt(from.getTime() - 86_400_000, rule.timezone);
  let cursor = Date.UTC(start.y, start.mo - 1, start.d);
  const end = to.getTime() + 2 * 86_400_000;
  while (cursor <= end && out.length < maxFires) {
    const day = new Date(cursor);
    const isoWeekday = ((day.getUTCDay() + 6) % 7) + 1;
    if (rule.weekdays.length === 0 || rule.weekdays.includes(isoWeekday)) {
      for (const hhmm of [...rule.local_times].sort()) {
        const [h, mi] = hhmm.split(':').map(Number);
        const local = {
          y: day.getUTCFullYear(),
          mo: day.getUTCMonth() + 1,
          d: day.getUTCDate(),
          h,
          mi,
        };
        const resolution = resolveLocalFire(
          local,
          rule.timezone,
          rule.gap_rule,
          rule.repeated_hour_rule,
        );
        const shifted = resolveLocalFire(
          local,
          rule.timezone,
          'shift_forward',
          rule.repeated_hour_rule,
        );
        const at =
          resolution.kind === 'fire'
            ? resolution.at
            : (shifted as { at: Date }).at;
        if (at.getTime() >= from.getTime() && at.getTime() <= to.getTime()) {
          out.push({
            local_key: `${day.toISOString().slice(0, 10)}T${hhmm}`,
            nominal_at: at,
            resolution,
          });
        }
      }
    }
    cursor += 86_400_000;
  }
  return out;
}

// ------------------------------------------------------ misfire / overlap (O-95-2)

export type MisfireRule = 'skip_and_record' | 'catch_up_one';
export type OverlapRule = 'forbid' | 'allow';

export type FireVerdict =
  | { action: 'run' }
  | {
      action: 'skip';
      reason: 'misfire' | 'overlap' | 'nonexistent_local_time' | 'disabled';
    };

/**
 * Decide each due logical fire (oldest first). A fire older than the grace is
 * a misfire: skip-and-record by default, or under catch_up_one exactly the most
 * recent misfire runs once. Overlap `forbid` skips while a run is in flight.
 */
export function decideDueFires(input: {
  fires: readonly LogicalFire[];
  now: Date;
  misfire_rule: MisfireRule;
  misfire_grace_seconds: number;
  overlap_rule: OverlapRule;
  run_in_flight: boolean;
  enabled: boolean;
}): Array<{ fire: LogicalFire; verdict: FireVerdict }> {
  const graceMs = input.misfire_grace_seconds * 1000;
  const due = input.fires.filter(
    (f) => f.nominal_at.getTime() <= input.now.getTime(),
  );
  const isLate = (f: LogicalFire) =>
    f.resolution.kind === 'fire' &&
    input.now.getTime() - f.nominal_at.getTime() > graceMs;
  const lateRunnable = due.filter(
    (f) => f.resolution.kind === 'fire' && isLate(f),
  );
  const catchUp =
    input.misfire_rule === 'catch_up_one'
      ? lateRunnable[lateRunnable.length - 1]
      : undefined;
  let inFlight = input.run_in_flight;
  return due.map((fire) => {
    let verdict: FireVerdict;
    if (!input.enabled) verdict = { action: 'skip', reason: 'disabled' };
    else if (fire.resolution.kind === 'skip')
      verdict = { action: 'skip', reason: 'nonexistent_local_time' };
    else if (isLate(fire) && fire !== catchUp)
      verdict = { action: 'skip', reason: 'misfire' };
    else if (input.overlap_rule === 'forbid' && inFlight)
      verdict = { action: 'skip', reason: 'overlap' };
    else {
      verdict = { action: 'run' };
      inFlight = true;
    }
    return { fire, verdict };
  });
}

/** FR-010: the version effective at an instant (append-only history, newest wins). */
export function versionEffectiveAt<
  T extends { version: number; effective_at: Date },
>(versions: readonly T[], at: Date): T | null {
  let best: T | null = null;
  for (const v of versions) {
    if (v.effective_at.getTime() > at.getTime()) continue;
    if (!best || v.version > best.version) best = v;
  }
  return best;
}
