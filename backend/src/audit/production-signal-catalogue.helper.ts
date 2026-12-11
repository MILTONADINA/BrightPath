/**
 * Feature 55 FR-011 - closed production-signal catalogue (LB-26 / J-C13).
 *
 * Each signal class names its kind, owner, runbook and a CLOSED set of label
 * values, so cardinality is bounded by construction and identifiers are never
 * labels. Values are aggregates only; a label value outside the allowlist, or
 * any value that looks like personal data, a token, an IP, a payload or an
 * exception message, is refused (canary-safe by construction).
 *
 * Alert thresholds are the spec's recommended defaults adopted provisionally
 * under OPS-ALERTING-THRESHOLDS (DECIDED-PENDING-EVIDENCE, final from LB-33).
 */

export type SignalCategory =
  | 'user_outcome'
  | 'latency'
  | 'traffic'
  | 'errors'
  | 'saturation'
  | 'age'
  | 'auth_denials'
  | 'provider_state';

export interface ProductionSignalClass {
  readonly name: string;
  readonly kind: 'counter' | 'histogram' | 'gauge';
  readonly category: SignalCategory;
  readonly owner: string;
  readonly runbook: string;
  readonly labels: Readonly<Record<string, readonly string[]>>;
  readonly provisionalAlert?: string;
}

const OWNER = 'platform-operations (OWNER-OPS-001 solo on-call)';
const OUTCOMES = [
  'applied',
  'received',
  'duplicate',
  'conflict',
  'rejected',
  'unavailable',
  'disabled',
];
const OPERATIONS = [
  'resend.email.delivery-status',
  'fixture.payment.settlement',
  'other',
];
const BUDGET_CLASSES = [
  'public',
  'auth',
  'export',
  'search',
  'provider',
  'control_plane',
];

export const PRODUCTION_SIGNAL_CATALOGUE: readonly ProductionSignalClass[] =
  Object.freeze([
    {
      name: 'provider_callback_total',
      kind: 'counter',
      category: 'provider_state',
      owner: OWNER,
      runbook: 'Callback signature failures',
      labels: { operation: OPERATIONS, outcome: OUTCOMES },
      provisionalAlert:
        '> 10 rejected signatures per provider account in 5 min',
    },
    {
      name: 'provider_callback_ack_latency',
      kind: 'histogram',
      category: 'latency',
      owner: OWNER,
      runbook: 'Callback signature failures',
      labels: { operation: OPERATIONS },
    },
    {
      name: 'provider_callback_body_mutation_suspected_total',
      kind: 'counter',
      category: 'errors',
      owner: OWNER,
      runbook: 'Callback signature failures',
      labels: { operation: OPERATIONS },
    },
    {
      name: 'reconciliation_age_seconds',
      kind: 'gauge',
      category: 'age',
      owner: OWNER,
      runbook: 'Reconciliation backlog',
      labels: { operation: OPERATIONS },
      provisionalAlert: 'any receipt in RECEIVED or CONFLICT older than 15 min',
    },
    {
      name: 'abuse_budget_denied_total',
      kind: 'counter',
      category: 'auth_denials',
      owner: OWNER,
      runbook: 'Budget false positives behind a shared network',
      labels: {
        operation_class: BUDGET_CLASSES,
        // `global` is the sign-in circuit breaker (INV-SEC-123).
        dimension: [
          'origin',
          'principal',
          'tenant',
          'origin_target',
          'target',
          'global',
        ],
      },
    },
    {
      name: 'abuse_budget_amplification_suppressed_total',
      kind: 'counter',
      category: 'traffic',
      owner: OWNER,
      runbook: 'Budget false positives behind a shared network',
      labels: { operation_class: BUDGET_CLASSES },
    },
    {
      name: 'quota_store_error_total',
      kind: 'counter',
      category: 'saturation',
      owner: OWNER,
      runbook: 'Budget false positives behind a shared network',
      labels: {},
      provisionalAlert: 'any increment sustained over 1 min',
    },
    {
      name: 'auth_denial_total',
      kind: 'counter',
      category: 'auth_denials',
      owner: OWNER,
      runbook: 'Callback signature failures',
      labels: { surface: ['callback', 'control_plane', 'reconcile'] },
    },
    {
      name: 'user_outcome_total',
      kind: 'counter',
      category: 'user_outcome',
      owner: OWNER,
      runbook: 'Reconciliation backlog',
      labels: {
        journey: ['reconcile', 'evidence_read', 'signals_read'],
        outcome: ['success', 'failure'],
      },
    },
    {
      // ADR-013 (delegated decision, not owner-signed): a request for a decoy
      // path. No legitimate client ever sends one. Labels are closed classes.
      name: 'tripwire_hit_total',
      kind: 'counter',
      category: 'traffic',
      owner: OWNER,
      runbook: 'Tripwire hit',
      labels: {
        decoy_class: [
          'admin_console',
          'debug_dump',
          'secret_file',
          'cms_probe',
        ],
        method: ['GET', 'HEAD', 'POST', 'other'],
      },
      provisionalAlert:
        'any admin_console or debug_dump hit; cms_probe and secret_file are reviewed daily',
    },
    {
      name: 'evidence_incomplete_total',
      kind: 'counter',
      category: 'errors',
      owner: OWNER,
      runbook: 'Key rotation',
      labels: {},
    },
  ] as ProductionSignalClass[]);

export const REQUIRED_SIGNAL_CATEGORIES: readonly SignalCategory[] = [
  'user_outcome',
  'latency',
  'traffic',
  'errors',
  'saturation',
  'age',
  'auth_denials',
  'provider_state',
];

/** Patterns that must never appear in a signal label or log field (SC-006). */
const FORBIDDEN_VALUE_PATTERNS: readonly RegExp[] = [
  /@/, // email
  /\b\d{1,3}(?:\.\d{1,3}){3}\b/, // IPv4
  /[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){2,7}/i, // IPv6
  /eyJ[A-Za-z0-9_-]{5,}/, // JWT
  /\+?\d[\d\s-]{7,}\d/, // phone
  /(?:error|exception|stack|at\s+\S+\s+\()/i, // exception text
  /[{}[\]\x22]/, // payload fragments
];

export function findSignalClass(
  name: string,
): ProductionSignalClass | undefined {
  return PRODUCTION_SIGNAL_CATALOGUE.find((s) => s.name === name);
}

export function valueLooksSensitive(value: string): boolean {
  return FORBIDDEN_VALUE_PATTERNS.some((p) => p.test(value));
}

/**
 * Normalise labels against the class allowlist. Returns null (refuse the
 * emission) for an unknown signal, an unknown label key or value, or a value
 * that looks sensitive.
 */
export function admitSignalLabels(
  name: string,
  labels: Record<string, string>,
): Record<string, string> | null {
  const signal = findSignalClass(name);
  if (!signal) return null;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(labels)) {
    const allowed = signal.labels[key];
    if (!allowed || !allowed.includes(value) || valueLooksSensitive(value))
      return null;
    out[key] = value;
  }
  if (Object.keys(out).length !== Object.keys(signal.labels).length)
    return null;
  return out;
}

/** FR-011 catalogue completeness: categories covered, owner + runbook set. */
export function signalCatalogueGaps(
  catalogue: readonly ProductionSignalClass[] = PRODUCTION_SIGNAL_CATALOGUE,
): string[] {
  const gaps: string[] = [];
  for (const category of REQUIRED_SIGNAL_CATEGORIES) {
    if (!catalogue.some((s) => s.category === category))
      gaps.push(`category:${category}`);
  }
  for (const s of catalogue) {
    if (!s.owner) gaps.push(`owner:${s.name}`);
    if (!s.runbook) gaps.push(`runbook:${s.name}`);
  }
  return gaps;
}

/** Maximum distinct series per signal: the product of its label value sets. */
export function signalCardinalityBound(signal: ProductionSignalClass): number {
  return Object.values(signal.labels).reduce(
    (n, values) => n * values.length,
    1,
  );
}
