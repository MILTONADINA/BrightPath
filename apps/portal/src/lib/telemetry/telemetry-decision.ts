/**
 * INV-SEC-029 — the recorded owner decision for optional browser telemetry.
 *
 * Which providers a browser may start is an owner decision
 * (OWNER-TELEMETRY-001, census LB-26). The question and its answers live in the
 * decision packet at `docs/product/owner-decisions/LB-26-TELEMETRY.md`.
 *
 * Until a reviewed change records the owner's answer here, the status is
 * `PENDING` and no provider is permitted. A build flag can only narrow what a
 * permitted provider does; it never widens what the decision permits.
 */
export const TELEMETRY_PROVIDERS = ['sentry', 'posthog'] as const;

export type TelemetryProvider = (typeof TELEMETRY_PROVIDERS)[number];

export type TelemetryDecision =
  | { readonly status: 'PENDING' }
  | {
      readonly status: 'DECIDED';
      readonly permitted: readonly TelemetryProvider[];
    };

/** Where the question, the options and the answer are recorded. */
export const TELEMETRY_DECISION_PACKET =
  'docs/product/owner-decisions/LB-26-TELEMETRY.md';

export const TELEMETRY_DECISION: TelemetryDecision = { status: 'PENDING' };
