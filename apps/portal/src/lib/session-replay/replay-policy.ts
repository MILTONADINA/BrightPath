/**
 * Feature 42 FR-019 / FR-020: portal replay policy and decision.
 *
 * Replay has its OWN event inventory, retention value and kill switch. They
 * are separate from operational counters (`../analytics`) and from crash
 * diagnostics (`../monitoring` / Sentry): approving counters never enables
 * crash payloads or replay. The default policy captures nothing and no
 * surface, field or event is approved anywhere in the repository.
 */
import {
  ALWAYS_EXCLUDED_REPLAY_FIELDS,
  CANARY_PATTERNS,
  REPLAY_CONTENT_KINDS,
  replaySurfaceKey,
  type ReplayContentKind,
  type ReplayDenial,
  type ReplayVariant,
  type TelemetryInventory,
} from './replay-vocabulary';

export interface ReplayPolicy {
  /** Replay's own kill switch; ON (true) by default. */
  readonly killSwitch: boolean;
  /** Inventories separately approved; each is independent. */
  readonly approvedInventories: ReadonlySet<TelemetryInventory>;
  /** Allowlisted low-risk surfaces, keyed `VARIANT:surface`. Empty by default. */
  readonly allowlistedSurfaces: ReadonlySet<string>;
  /** Field names never captured even on an allowlisted surface. */
  readonly excludedFields: ReadonlySet<string>;
  /** Replay's own event inventory (event type names). Empty by default. */
  readonly replayEventInventory: ReadonlySet<string>;
  /** Replay's own retention; null means none approved, so nothing captures. */
  readonly retentionDays: number | null;
}

export interface ReplayContext {
  readonly consent: 'GRANTED' | 'WITHDRAWN' | 'UNKNOWN';
  readonly providerAvailable: boolean;
}

export interface ReplayCandidate {
  readonly variant: ReplayVariant;
  readonly surface: string;
  readonly eventType: string;
  readonly contentKind: ReplayContentKind;
  readonly record: Readonly<Record<string, unknown>>;
}

export type ReplayDecision =
  | { readonly capture: true }
  | { readonly capture: false; readonly reason: ReplayDenial };

export const DEFAULT_REPLAY_POLICY: ReplayPolicy = Object.freeze({
  killSwitch: true,
  approvedInventories: new Set<TelemetryInventory>(),
  allowlistedSurfaces: new Set<string>(),
  excludedFields: new Set(ALWAYS_EXCLUDED_REPLAY_FIELDS),
  replayEventInventory: new Set<string>(),
  retentionDays: null,
});

export const DEFAULT_REPLAY_CONTEXT: ReplayContext = Object.freeze({
  consent: 'UNKNOWN',
  providerAvailable: false,
});

/** Same rule as the backend: canary pattern or an always-excluded JSON key. */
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

/** Drop excluded fields (policy + always-excluded) from a flat record. */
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

function isStaticContent(kind: unknown): boolean {
  // Unknown kinds are denied: only the literal STATIC member is eligible.
  return kind === REPLAY_CONTENT_KINDS[0];
}

/**
 * Backend `decideReplayCapture` order, with the two surface-only denials
 * (EVENT_NOT_IN_INVENTORY, CONTENT_EXCLUDED) checked after the allowlist and
 * before the canary scrub. The controller passes the RAW record, so a canary
 * in a field that redaction would drop still denies the whole event (stricter
 * than redact-then-check); redaction then applies to what is admitted.
 */
export function decideSurfaceReplayCapture(
  policy: ReplayPolicy,
  context: ReplayContext,
  candidate: ReplayCandidate,
): ReplayDecision {
  const deny = (reason: ReplayDenial): ReplayDecision => ({
    capture: false,
    reason,
  });
  if (policy.killSwitch) return deny('KILL_SWITCH');
  if (!policy.approvedInventories.has('SESSION_REPLAY'))
    return deny('NOT_APPROVED');
  if (policy.retentionDays === null || policy.retentionDays < 1)
    return deny('NO_RETENTION');
  if (context.consent !== 'GRANTED') return deny('NO_CONSENT');
  if (!context.providerAvailable) return deny('PROVIDER_UNAVAILABLE');
  const key = replaySurfaceKey(candidate.variant, candidate.surface);
  if (!policy.allowlistedSurfaces.has(key))
    return deny('SURFACE_NOT_ALLOWLISTED');
  if (!policy.replayEventInventory.has(candidate.eventType))
    return deny('EVENT_NOT_IN_INVENTORY');
  if (!isStaticContent(candidate.contentKind)) return deny('CONTENT_EXCLUDED');
  if (containsSensitiveCanary(candidate.record)) return deny('SENSITIVE_CANARY');
  return { capture: true };
}

/**
 * Inventory independence: approving one inventory never implies another.
 * Crash diagnostics additionally require the seeded-canary scrub proof.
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
