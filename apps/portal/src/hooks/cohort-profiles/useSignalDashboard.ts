/**
 * US-08.4: operator signal read for one journey (GET /ops/signals/:journey).
 * Health is derived only from the backend's state: UNKNOWN and MISSING are
 * alerting, and an empty or failed read is never healthy.
 */
import { useQuery } from "@tanstack/react-query";
import {
  classifyCohortError,
  fetchJourneySignals,
  JOURNEY_PATTERN,
  type JourneySignal,
  type JourneySignalsView,
} from "./cohort-profiles-api";

export type SignalHealth = "healthy" | "alerting" | "unknown";

/** Outcome groups shown in separate columns (request, acceptance, outcome). */
export const REQUEST_OUTCOMES = ["requested"];
export const ACCEPTANCE_OUTCOMES = ["accepted"];

export function signalHealth(signal: JourneySignal): SignalHealth {
  if (signal.state === "UNKNOWN") return "unknown";
  if (signal.alerting || signal.state === "MISSING") return "alerting";
  return "healthy";
}

export function outcomeCount(signal: JourneySignal, outcomes: readonly string[]): number {
  return signal.outcomes
    .filter((o) => outcomes.includes(o.outcome))
    .reduce((sum, o) => sum + o.count, 0);
}

/** Final outcomes: everything that is neither a request nor an acceptance. */
export function finalOutcomes(signal: JourneySignal): { outcome: string; count: number }[] {
  return signal.outcomes.filter(
    (o) => !REQUEST_OUTCOMES.includes(o.outcome) && !ACCEPTANCE_OUTCOMES.includes(o.outcome),
  );
}

export function formatAge(seconds: number | null): string {
  if (seconds === null) return "No data";
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)} h`;
  return `${Math.floor(seconds / 86_400)} d`;
}

export function isValidJourney(journey: string): boolean {
  return JOURNEY_PATTERN.test(journey);
}

export function useSignalDashboard(journey: string | null, enabled = true) {
  const active = enabled && !!journey && isValidJourney(journey);
  const query = useQuery<JourneySignalsView, Error>({
    queryKey: ["cohort-profiles", "signals", journey],
    queryFn: () => fetchJourneySignals(journey as string),
    enabled: active,
    retry: false,
    gcTime: 0,
    refetchInterval: active ? 60_000 : false,
    refetchOnWindowFocus: false,
  });
  return {
    ...query,
    errorKind: query.error ? classifyCohortError(query.error) : null,
  };
}
