/**
 * Feature 42 FR-019 / FR-020 / US-42.8 (BP-SESSION-REPLAY-001,
 * BP-SESSION-REPLAY-CAPTURE-001): session replay control.
 *
 * Default OFF. Replay is a SEPARATE inventory from operational counters and
 * crash diagnostics: approving latency counters never enables crash payloads
 * or replay. Capture happens only when every condition holds:
 *   kill switch off AND replay approved AND consent granted (not withdrawn)
 *   AND provider available AND the surface is on the approved allowlist AND
 *   the field is not excluded AND the payload carries no sensitive canary.
 * A known consent withdrawal or kill switch drops queued replay immediately.
 *
 * No replay SDK is shipped on any surface and no surface is approved, so the
 * default policy captures nothing.
 */
export type TelemetryInventory =
  'OPERATIONAL_COUNTERS' | 'CRASH_DIAGNOSTICS' | 'SESSION_REPLAY';
export type ReplayVariant = 'WEB' | 'NATIVE';

export interface ReplayPolicy {
  readonly killSwitch: boolean;
  /** Inventories separately approved; each is independent. */
  readonly approvedInventories: ReadonlySet<TelemetryInventory>;
  /** Allowlisted low-risk surfaces, e.g. 'WEB:/status'. Empty by default. */
  readonly allowlistedSurfaces: ReadonlySet<string>;
  /** Field names never captured even on an allowlisted surface. */
  readonly excludedFields: ReadonlySet<string>;
  readonly retentionDays: number | null;
}

/** Fields excluded on every surface regardless of approval. */
export const ALWAYS_EXCLUDED_REPLAY_FIELDS: readonly string[] = Object.freeze([
  'password',
  'totp',
  'otp',
  'token',
  'access_token',
  'refresh_token',
  'authorization',
  'cookie',
  'csrf',
  'grade',
  'score',
  'health',
  'diagnosis',
  'allergy',
  'device_fingerprint',
  'source_map',
]);

export const DEFAULT_REPLAY_POLICY: ReplayPolicy = Object.freeze({
  killSwitch: true,
  approvedInventories: new Set<TelemetryInventory>(),
  allowlistedSurfaces: new Set<string>(),
  excludedFields: new Set(ALWAYS_EXCLUDED_REPLAY_FIELDS),
  retentionDays: null,
});

export interface ReplayContext {
  readonly consent: 'GRANTED' | 'WITHDRAWN' | 'UNKNOWN';
  readonly providerAvailable: boolean;
}

/**
 * One vocabulary for the backend policy and both surface controllers
 * (`apps/portal/src/lib/session-replay`, `apps/flutter/lib/core/session_replay`).
 * The surfaces cannot import this file, so their row-named tests read it and
 * fail when a surface copy drifts from these lists.
 *
 * `EVENT_NOT_IN_INVENTORY` and `CONTENT_EXCLUDED` are produced by the surface
 * controllers only: an event type outside replay's own event inventory, and
 * input, dynamic content or accessibility input, never reach
 * `decideReplayCapture`.
 */
export const REPLAY_VARIANTS = Object.freeze(['WEB', 'NATIVE'] as const);

export const TELEMETRY_INVENTORIES = Object.freeze([
  'OPERATIONAL_COUNTERS',
  'CRASH_DIAGNOSTICS',
  'SESSION_REPLAY',
] as const);

export const REPLAY_DENIALS = Object.freeze([
  'KILL_SWITCH',
  'NOT_APPROVED',
  'NO_RETENTION',
  'NO_CONSENT',
  'PROVIDER_UNAVAILABLE',
  'SURFACE_NOT_ALLOWLISTED',
  'EVENT_NOT_IN_INVENTORY',
  'CONTENT_EXCLUDED',
  'SENSITIVE_CANARY',
] as const);

export type ReplayDenial = (typeof REPLAY_DENIALS)[number];

/** Content kinds a surface classifies before capture; only STATIC is eligible. */
export const REPLAY_CONTENT_KINDS = Object.freeze([
  'STATIC',
  'INPUT',
  'DYNAMIC_CONTENT',
  'ACCESSIBILITY_INPUT',
] as const);

/** Signals named by US-42.8; a detail never carries the denied payload. */
export const REPLAY_PRIVACY_SIGNALS = Object.freeze({
  CAPTURE_DENIED: 'privacy_capture_denied',
  EVENT_SCHEMA_DENIED: 'event_schema_denied',
  EXTERNAL_DISCLOSURE_DENIED: 'external_disclosure_denied',
} as const);

export function replaySurfaceKey(
  variant: ReplayVariant,
  surface: string,
): string {
  return `${variant}:${surface}`;
}

/** Sensitive canaries that must never appear in a crash or replay payload. */
export const CANARY_PATTERNS: readonly RegExp[] = [
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/, // JWT
  /\bsb[ar]?_[A-Za-z0-9]{10,}\b/, // provider key/refresh shapes
  /__Host-bp_session=/i,
  /\bx-bp-csrf\b/i,
  /\b(grade|score|diagnosis|allergy|medication)\s*[:=]/i,
  /\bdevice[_-]?fingerprint\b/i,
  /\/\/[#@]\s*sourceMappingURL=/,
  /\.map\b["']?\s*$/m,
];

export function containsSensitiveCanary(payload: unknown): boolean {
  let text: string;
  try {
    text =
      typeof payload === 'string' ? payload : (JSON.stringify(payload) ?? '');
  } catch {
    return true; // Unserializable payloads are refused, never partially sent.
  }
  if (CANARY_PATTERNS.some((pattern) => pattern.test(text))) return true;
  const excluded = new Set(ALWAYS_EXCLUDED_REPLAY_FIELDS);
  for (const match of text.matchAll(/"([^"]+)"\s*:/g)) {
    if (excluded.has(match[1].toLowerCase())) return true;
  }
  return false;
}

export function decideReplayCapture(
  policy: ReplayPolicy,
  context: ReplayContext,
  variant: ReplayVariant,
  surface: string,
  payload: unknown,
):
  | { readonly capture: true }
  | { readonly capture: false; readonly reason: ReplayDenial } {
  const deny = (reason: ReplayDenial) => ({ capture: false as const, reason });
  if (policy.killSwitch) return deny('KILL_SWITCH');
  if (!policy.approvedInventories.has('SESSION_REPLAY'))
    return deny('NOT_APPROVED');
  if (policy.retentionDays === null || policy.retentionDays < 1)
    return deny('NO_RETENTION');
  if (context.consent !== 'GRANTED') return deny('NO_CONSENT');
  if (!context.providerAvailable) return deny('PROVIDER_UNAVAILABLE');
  if (!policy.allowlistedSurfaces.has(replaySurfaceKey(variant, surface)))
    return deny('SURFACE_NOT_ALLOWLISTED');
  if (containsSensitiveCanary(payload)) return deny('SENSITIVE_CANARY');
  return { capture: true };
}

/** Drop excluded fields (policy + always-excluded) from a flat event record. */
export function redactReplayFields(
  policy: ReplayPolicy,
  record: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const excluded = new Set(
    [...ALWAYS_EXCLUDED_REPLAY_FIELDS, ...policy.excludedFields].map((f) =>
      f.toLowerCase(),
    ),
  );
  return Object.fromEntries(
    Object.entries(record).filter(([key]) => !excluded.has(key.toLowerCase())),
  );
}

/**
 * Inventory independence: approving one inventory never implies another.
 * Crash diagnostics additionally require the seeded-canary scrub test (LB-26),
 * represented by `crashScrubProven`.
 */
export function inventoryEnabled(
  policy: ReplayPolicy,
  inventory: TelemetryInventory,
  crashScrubProven = false,
): boolean {
  if (policy.killSwitch && inventory !== 'OPERATIONAL_COUNTERS') return false;
  if (!policy.approvedInventories.has(inventory)) return false;
  return inventory !== 'CRASH_DIAGNOSTICS' || crashScrubProven;
}
