/**
 * Missing-signal state (feature 08 FR-004, BP-BLUEPRINT-0492-AC-001). Absence is
 * never healthy: no observation is UNKNOWN and alerting; an observation older
 * than the inventory's threshold is MISSING and alerting. Pure.
 */
export type SignalState = 'OBSERVED' | 'MISSING' | 'UNKNOWN';

export interface SignalStateView {
  state: SignalState;
  alerting: boolean;
  last_seen: string | null;
  state_age_seconds: number | null;
}

export function signalState(
  lastSeen: Date | null,
  missingAfterSeconds: number,
  now: Date,
): SignalStateView {
  if (!lastSeen) {
    return {
      state: 'UNKNOWN',
      alerting: true,
      last_seen: null,
      state_age_seconds: null,
    };
  }
  const age = Math.max(
    0,
    Math.floor((now.getTime() - lastSeen.getTime()) / 1000),
  );
  const missing = age > missingAfterSeconds;
  return {
    state: missing ? 'MISSING' : 'OBSERVED',
    alerting: missing,
    last_seen: lastSeen.toISOString(),
    state_age_seconds: age,
  };
}
