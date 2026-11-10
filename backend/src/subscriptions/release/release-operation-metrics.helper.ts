/**
 * Feature 93 observability counters (Observability & Operations). In-process
 * counters exported for the metrics scrape; names follow the spec.
 */
export const feature93Metrics = {
  release_operation_denied_total: 0,
  subscription_transition_total: new Map<string, number>(),
  renewal_duplicate_converged_total: 0,
  past_due_entered_total: 0,
};

export function countTransition(transition: string, outcome: string): void {
  const key = `${transition}|${outcome}`;
  const map = feature93Metrics.subscription_transition_total;
  map.set(key, (map.get(key) ?? 0) + 1);
}
