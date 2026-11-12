/**
 * Feature 42 FR-019 / FR-020 / US-42.8 (BP-SESSION-REPLAY-001,
 * BP-SESSION-REPLAY-CAPTURE-001): portal copy of the session-replay
 * vocabulary.
 *
 * The backend policy (`backend/src/session-replay/session-replay.policy.ts`)
 * is the source of truth. The portal cannot import backend code, so every
 * list below is a literal copy and the row-named tests in this directory read
 * the backend file and fail when a copy drifts. Never edit one side alone.
 */
export const REPLAY_VARIANTS = Object.freeze(['WEB', 'NATIVE'] as const);
export type ReplayVariant = (typeof REPLAY_VARIANTS)[number];

export const TELEMETRY_INVENTORIES = Object.freeze([
  'OPERATIONAL_COUNTERS',
  'CRASH_DIAGNOSTICS',
  'SESSION_REPLAY',
] as const);
export type TelemetryInventory = (typeof TELEMETRY_INVENTORIES)[number];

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

/** Content kinds classified before capture; only STATIC is eligible. */
export const REPLAY_CONTENT_KINDS = Object.freeze([
  'STATIC',
  'INPUT',
  'DYNAMIC_CONTENT',
  'ACCESSIBILITY_INPUT',
] as const);
export type ReplayContentKind = (typeof REPLAY_CONTENT_KINDS)[number];

/** Signals named by US-42.8; a signal never carries the denied payload. */
export const REPLAY_PRIVACY_SIGNALS = Object.freeze({
  CAPTURE_DENIED: 'privacy_capture_denied',
  EVENT_SCHEMA_DENIED: 'event_schema_denied',
  EXTERNAL_DISCLOSURE_DENIED: 'external_disclosure_denied',
} as const);
export type ReplayPrivacySignal =
  (typeof REPLAY_PRIVACY_SIGNALS)[keyof typeof REPLAY_PRIVACY_SIGNALS];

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

/** Sensitive canaries that must never appear in a crash or replay payload. */
export const CANARY_PATTERNS: readonly RegExp[] = Object.freeze([
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/, // JWT
  /\bsb[ar]?_[A-Za-z0-9]{10,}\b/, // provider key/refresh shapes
  /__Host-bp_session=/i,
  /\bx-bp-csrf\b/i,
  /\b(grade|score|diagnosis|allergy|medication)\s*[:=]/i,
  /\bdevice[_-]?fingerprint\b/i,
  /\/\/[#@]\s*sourceMappingURL=/,
  /\.map\b["']?\s*$/m,
]);

export function replaySurfaceKey(
  variant: ReplayVariant,
  surface: string,
): string {
  return `${variant}:${surface}`;
}
