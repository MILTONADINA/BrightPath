/**
 * BPB-SECURITY-KEYS-SUPPLY-CHAIN D2 - pure policy helper (non-activating).
 *
 * Verdict functions for feature 80: the key-version state machine, the
 * versioned ciphertext envelope grammar, purpose separation, encrypted-search
 * refusal, and the native transport/claim rules. Supply-chain gate rules live
 * in production-licenses.helper.ts, provenance and SBOM rules in
 * deployment-artifact-identity.helper.ts, and secret hygiene in
 * security-secret-hygiene.helper.ts; all are re-exported here so the D2 anchor
 * has one import surface.
 *
 * No I/O: no Prisma, no Nest, no clock (callers pass `now`), no network, and
 * no key material. It enables no route and grants no authority.
 *
 * Spec: features/feature-80-security-keys-supply-chain.md (FR-002..FR-019).
 */

export * from './production-licenses.helper';
export * from './deployment-artifact-identity.helper';
export * from './security-secret-hygiene.helper';

// ------------------------------------------------------------------ verdicts

/** KeysSupplyChainDecision (Key Entities): allow, deny-with-reason, or fail-gate. */
export type KeysSupplyChainDecision =
  | { kind: 'ALLOW' }
  | { kind: 'DENY'; reason: string }
  | { kind: 'FAIL_GATE'; rule: string; detail?: string };

export const allow = (): KeysSupplyChainDecision => ({ kind: 'ALLOW' });
export const deny = (reason: string): KeysSupplyChainDecision => ({
  kind: 'DENY',
  reason,
});
export const failGate = (
  rule: string,
  detail?: string,
): KeysSupplyChainDecision => ({ kind: 'FAIL_GATE', rule, detail });

// ------------------------------------------------------- key versions (FR-003)

/** FR-005: one key per purpose; the closed purpose catalogue. */
export const KEY_PURPOSES = [
  'FIELD_ENCRYPTION',
  'BFF_SESSION_CUSTODY',
  'PASSKEY_MATERIAL',
  'CURSOR_SIGNING',
  'TOKEN_SIGNING',
  'AUDIT_CHECKPOINT',
  'BLIND_INDEX',
] as const;
export type KeyPurpose = (typeof KEY_PURPOSES)[number];

export type KeyState = 'ACTIVE' | 'DECRYPT_ONLY' | 'RETIRED';

export interface KeyVersionView {
  purpose: KeyPurpose;
  key_id: string;
  state: KeyState;
  created_at: Date;
  rotated_at: Date | null;
  retire_after: Date | null;
}

/** Only ACTIVE encrypts; ACTIVE and DECRYPT_ONLY decrypt; RETIRED does neither. */
export function canEncryptWith(state: KeyState): boolean {
  return state === 'ACTIVE';
}
export function canDecryptWith(state: KeyState): boolean {
  return state === 'ACTIVE' || state === 'DECRYPT_ONLY';
}

/** Exactly one ACTIVE version per purpose; zero or two is a broken keyring. */
export function checkOneActivePerPurpose(
  versions: readonly KeyVersionView[],
): KeysSupplyChainDecision {
  for (const purpose of KEY_PURPOSES) {
    const scoped = versions.filter((v) => v.purpose === purpose);
    if (scoped.length === 0) continue;
    const active = scoped.filter((v) => v.state === 'ACTIVE').length;
    if (active !== 1) return failGate('ONE_ACTIVE_PER_PURPOSE', purpose);
  }
  return allow();
}

/** Ten retained versions per purpose (Non-Functional Requirements, Scale). */
export const MAX_RETAINED_VERSIONS_PER_PURPOSE = 10;

/**
 * Rotation adds a version and demotes the previous ACTIVE to DECRYPT_ONLY; it
 * never re-encrypts in place and never drops a retained version (FR-003).
 * Idempotent per (purpose, requested key id): a repeat returns the same set.
 */
export function planRotation(
  versions: readonly KeyVersionView[],
  purpose: KeyPurpose,
  newKeyId: string,
  now: Date,
):
  | { ok: true; versions: KeyVersionView[]; replay: boolean }
  | { ok: false; reason: string } {
  const scoped = versions.filter((v) => v.purpose === purpose);
  const existing = scoped.find((v) => v.key_id === newKeyId);
  if (existing) {
    return existing.state === 'ACTIVE'
      ? { ok: true, versions: [...versions], replay: true }
      : { ok: false, reason: 'KEY_ID_ALREADY_USED' };
  }
  const retained = scoped.filter((v) => v.state !== 'RETIRED').length;
  if (retained >= MAX_RETAINED_VERSIONS_PER_PURPOSE)
    return { ok: false, reason: 'RETAINED_VERSION_LIMIT' };
  const next = versions.map((v) =>
    v.purpose === purpose && v.state === 'ACTIVE'
      ? { ...v, state: 'DECRYPT_ONLY' as const, rotated_at: now }
      : v,
  );
  next.push({
    purpose,
    key_id: newKeyId,
    state: 'ACTIVE',
    created_at: now,
    rotated_at: null,
    retire_after: null,
  });
  return { ok: true, versions: next, replay: false };
}

/**
 * Retirement waits for the longest backup retention and the rollback horizon
 * (Failure Modes: "Vercel rollback resurrects a retired key"): a version may
 * retire only after `retire_after`, and never while ACTIVE.
 */
export function canRetire(version: KeyVersionView, now: Date): boolean {
  if (version.state !== 'DECRYPT_ONLY') return false;
  if (!version.retire_after) return false;
  return now.getTime() >= version.retire_after.getTime();
}

// ---------------------------------------------------- envelope grammar (FR-003)

/** `bp1.<alg>.<key_id>.<base64url(iv|tag|ciphertext)>`; algorithm and key id travel with the ciphertext. */
export const ENVELOPE_PREFIX = 'bp1';
export const ENVELOPE_ALGORITHMS = ['A256GCM'] as const;
export type EnvelopeAlgorithm = (typeof ENVELOPE_ALGORITHMS)[number];
const KEY_ID = /^[A-Za-z0-9_-]{1,64}$/;
const B64URL = /^[A-Za-z0-9_-]+$/;

export type ParsedEnvelope =
  | {
      kind: 'ENVELOPE';
      algorithm: EnvelopeAlgorithm;
      keyId: string;
      payload: string;
    }
  | { kind: 'LEGACY' }
  | { kind: 'MALFORMED' };

export function parseEnvelope(stored: string): ParsedEnvelope {
  if (!stored.startsWith(`${ENVELOPE_PREFIX}.`)) return { kind: 'LEGACY' };
  const parts = stored.split('.');
  if (parts.length !== 4) return { kind: 'MALFORMED' };
  const [, alg, keyId, payload] = parts;
  if (!(ENVELOPE_ALGORITHMS as readonly string[]).includes(alg))
    return { kind: 'MALFORMED' };
  if (!KEY_ID.test(keyId) || !B64URL.test(payload))
    return { kind: 'MALFORMED' };
  return {
    kind: 'ENVELOPE',
    algorithm: alg as EnvelopeAlgorithm,
    keyId,
    payload,
  };
}

export function formatEnvelope(
  algorithm: EnvelopeAlgorithm,
  keyId: string,
  payload: string,
): string {
  if (!KEY_ID.test(keyId)) throw new Error('invalid key id');
  return `${ENVELOPE_PREFIX}.${algorithm}.${keyId}.${payload}`;
}

// --------------------------------------------- fail-closed decryption (FR-004)

export type DecryptOutcome =
  | { kind: 'PLAINTEXT'; value: string }
  | { kind: 'LEGACY_PLAINTEXT_IN_WINDOW'; value: string }
  | { kind: 'DECRYPTION_FAILED' };

/**
 * A stored value is returned as plaintext after a decryption failure only
 * inside a bounded, flagged migration window that ends by contract; outside
 * it (or with no window configured) the outcome is the typed failure.
 */
export function legacyPlaintextAdmitted(
  windowEndsAt: Date | null,
  now: Date,
): boolean {
  return windowEndsAt !== null && now.getTime() < windowEndsAt.getTime();
}

// -------------------------------------------------- purpose separation (FR-005)

export interface KeyBinding {
  purpose: KeyPurpose;
  /** 12-hex fingerprint prefix of the key's root secret; never material. */
  root_fingerprint: string;
  /** Name of the secret the key is rooted in. */
  root_secret_name: string;
}

/** Provider JWT verification material may never root an application key. */
export const PROVIDER_JWT_SECRET_NAMES = Object.freeze([
  'SUPABASE_JWT_SECRET',
]);

export function checkPurposeSeparation(
  bindings: readonly KeyBinding[],
): KeysSupplyChainDecision {
  const seen = new Map<string, KeyPurpose>();
  for (const b of bindings) {
    if (PROVIDER_JWT_SECRET_NAMES.includes(b.root_secret_name))
      return failGate('PROVIDER_JWT_ROOT', b.purpose);
    const prior = seen.get(b.root_fingerprint);
    if (prior && prior !== b.purpose)
      return failGate('KEY_REUSED_ACROSS_PURPOSES', `${prior}+${b.purpose}`);
    seen.set(b.root_fingerprint, b.purpose);
  }
  return allow();
}

// ------------------------------------------------ encrypted search (FR-006)

export type SearchMode = 'EQUALITY' | 'PREFIX' | 'SUBSTRING' | 'RANGE';

export interface SearchPolicy {
  data_class: string;
  /** Null when the class has no blind-index design: every search is refused. */
  blind_index: null | { key_purpose: 'BLIND_INDEX'; modes: SearchMode[] };
}

export function decideEncryptedSearch(
  policy: SearchPolicy | undefined,
  mode: SearchMode,
): KeysSupplyChainDecision {
  if (!policy) return deny('DATA_CLASS_UNKNOWN');
  if (!policy.blind_index) return deny('ENCRYPTED_SEARCH_REFUSED');
  if (!policy.blind_index.modes.includes(mode))
    return deny('SEARCH_MODE_NOT_IN_POLICY');
  return allow();
}

// ---------------------------------------- native trust and claims (FR-015..019)

export type PinPolicy = 'DISABLED';
/** FR-016 / O-80-4: pinning stays DISABLED until an accepted mobile ADR. */
export const DEFAULT_PIN_POLICY: PinPolicy = 'DISABLED';

export interface TlsObservation {
  chain_valid: boolean;
  hostname_valid: boolean;
  /** True when an app callback would accept a chain the platform rejected. */
  callback_accepts_invalid_chain: boolean;
}

export type TransportOutcome = 'TRUSTED' | 'UNAVAILABLE' | 'INDETERMINATE';

/**
 * FR-015/FR-017: platform validation decides; a callback may only restrict.
 * An invalid chain or hostname is UNAVAILABLE no matter what a callback says.
 */
export function transportOutcome(o: TlsObservation): TransportOutcome {
  if (!o.chain_valid || !o.hostname_valid) return 'UNAVAILABLE';
  return 'TRUSTED';
}

/** A `badCertificateCallback` runs only for invalid chains: never pinning evidence. */
export function isAcceptablePinEvidence(_o: TlsObservation): boolean {
  return false;
}

export const CLIENT_CLAIM_KINDS = [
  'DEVICE_INTEGRITY',
  'ROOT_JAILBREAK',
  'BIOMETRIC_PRESENCE',
  'DISTRIBUTION_CHANNEL',
  'APP_SIGNATURE',
  'TLS_FAILURE',
] as const;
export type ClientClaimKind = (typeof CLIENT_CLAIM_KINDS)[number];

/** Fields a client may send that must never become authority (FR-019). */
export const CLIENT_AUTHORITY_FIELDS = Object.freeze([
  'tenant_id',
  'organization_id',
  'school_id',
  'role',
  'roles',
  'capabilities',
  'telemetry_consent',
  'available',
  'trusted',
]);

/**
 * FR-019: a client claim is telemetry-class data. It grants no authority, no
 * telemetry permission and no availability, whatever its value.
 */
export function claimAuthority(_kind: ClientClaimKind, _value: unknown) {
  return Object.freeze({
    grants_authority: false,
    grants_telemetry_permission: false,
    grants_availability: false,
  });
}
