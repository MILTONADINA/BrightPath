/**
 * Feature 80 FR-005 (BP-BLUEPRINT-0425-001): one key per purpose.
 *
 * Every keyed digest or capability the backend computes uses its own key,
 * derived with HKDF-SHA256 (node:crypto, no hand-rolled primitive) from the
 * validated ENCRYPTION_KEY root and a distinct `info` label per closed
 * purpose. No purpose ever MACs with the raw root, so a leaked or misused
 * digest key for one purpose says nothing about another purpose or about
 * stored-field encryption (whose FieldKeyring derives its own key under
 * `brightpath/FIELD_ENCRYPTION`).
 *
 * The provider's JWT verification material (SUPABASE_JWT_SECRET) is never a
 * root: the only root this helper reads is ENCRYPTION_KEY.
 *
 * Overlap (rollout migration step 3): new digests and tokens use the purpose
 * key. Verification ALSO accepts the legacy raw-root HMAC only inside an
 * explicit bounded window, `PURPOSE_KEY_LEGACY_DIGEST_UNTIL` (ISO-8601 end
 * instant). Unset, invalid or past means no legacy acceptance (fail closed).
 * The window end is an owner decision; the default is closed.
 *
 * Nothing here logs, serialises or returns key material.
 */
import { createHash, createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import { validatedSecret } from '../config/validated-secrets';
import { legacyPlaintextAdmitted } from './graph-security-keys-supply-chain-policy-helper';
import type { KeyBinding } from './graph-security-keys-supply-chain-policy-helper';

/** Closed catalogue of digest/capability purposes (FR-005). */
export const DIGEST_KEY_PURPOSES = [
  'PASSKEY_DIGEST',
  'INVITATION_TOKEN',
  'INVITATION_CONTACT',
  'ONBOARDING_OTP',
  'GRADE_REVIVAL_CAPABILITY',
  'LIST_CURSOR',
] as const;
export type DigestKeyPurpose = (typeof DIGEST_KEY_PURPOSES)[number];

/** HKDF info label per purpose; distinct from every FieldKeyring label. */
export const PURPOSE_KEY_INFO: Readonly<Record<DigestKeyPurpose, string>> =
  Object.freeze({
    PASSKEY_DIGEST: 'brightpath/digest/PASSKEY_DIGEST/v1',
    INVITATION_TOKEN: 'brightpath/digest/INVITATION_TOKEN/v1',
    INVITATION_CONTACT: 'brightpath/digest/INVITATION_CONTACT/v1',
    ONBOARDING_OTP: 'brightpath/digest/ONBOARDING_OTP/v1',
    GRADE_REVIVAL_CAPABILITY: 'brightpath/digest/GRADE_REVIVAL_CAPABILITY/v1',
    LIST_CURSOR: 'brightpath/digest/LIST_CURSOR/v1',
  });

/**
 * Labels the field envelope derives under (field-envelope.helper.ts). Listed
 * so the separation spec can prove no digest purpose collides with them.
 */
export const FIELD_ENVELOPE_INFO_LABELS = Object.freeze([
  'brightpath/FIELD_ENCRYPTION',
  'brightpath/BLIND_INDEX',
  'brightpath/mac',
]);

/** Fixed HKDF salt for the digest family; the root secret supplies entropy. */
const PURPOSE_KEY_SALT = 'brightpath/purpose-keys/salt/v1';
const PURPOSE_KEY_BYTES = 32;

/** The one root secret name; SUPABASE_JWT_SECRET is never accepted. */
export const PURPOSE_KEY_ROOT_SECRET = 'ENCRYPTION_KEY' as const;

/** Env var naming the end of the legacy raw-root digest window. */
export const LEGACY_DIGEST_WINDOW_ENV = 'PURPOSE_KEY_LEGACY_DIGEST_UNTIL';

export class PurposeKeyUnavailableError extends Error {
  readonly code = 'PURPOSE_KEY_UNAVAILABLE' as const;
  constructor(readonly purpose: DigestKeyPurpose) {
    super(`PURPOSE_KEY_UNAVAILABLE: ${purpose}`);
    this.name = 'PurposeKeyUnavailableError';
  }
}

/** Pure derivation: one root plus a purpose label gives one 32-byte key. */
export function derivePurposeKey(
  root: string,
  purpose: DigestKeyPurpose,
): Buffer {
  if (!root) throw new PurposeKeyUnavailableError(purpose);
  return Buffer.from(
    hkdfSync(
      'sha256',
      root,
      PURPOSE_KEY_SALT,
      PURPOSE_KEY_INFO[purpose],
      PURPOSE_KEY_BYTES,
    ),
  );
}

let cache: { root: string; keys: Map<DigestKeyPurpose, Buffer> } | null = null;

function readRoot(purpose: DigestKeyPurpose): string {
  try {
    return validatedSecret(PURPOSE_KEY_ROOT_SECRET);
  } catch {
    throw new PurposeKeyUnavailableError(purpose);
  }
}

/** The derived key for a purpose; cached per root value. */
export function purposeKey(purpose: DigestKeyPurpose): Buffer {
  const root = readRoot(purpose);
  if (!cache || cache.root !== root) cache = { root, keys: new Map() };
  let key = cache.keys.get(purpose);
  if (!key) {
    key = derivePurposeKey(root, purpose);
    cache.keys.set(purpose, key);
  }
  return key;
}

/** Test seam: forget derived keys. */
export function resetPurposeKeysForTest(): void {
  cache = null;
}

export type DigestEncoding = 'hex' | 'base64url';

function hmacParts(
  key: Buffer | string,
  parts: readonly string[],
  encoding: DigestEncoding,
): string {
  const mac = createHmac('sha256', key);
  parts.forEach((part, index) => {
    if (index > 0) mac.update('\0');
    mac.update(part, 'utf8');
  });
  return mac.digest(encoding);
}

/** New-form digest: HMAC-SHA256 under the purpose key over `\0`-joined parts. */
export function purposeDigest(
  purpose: DigestKeyPurpose,
  parts: readonly string[],
  encoding: DigestEncoding = 'hex',
): string {
  return hmacParts(purposeKey(purpose), parts, encoding);
}

/** End of the legacy raw-root digest window, or null (closed). */
export function legacyDigestWindowEnd(
  raw: string | undefined = process.env[LEGACY_DIGEST_WINDOW_ENV],
): Date | null {
  if (!raw) return null;
  const at = Date.parse(raw);
  return Number.isFinite(at) ? new Date(at) : null;
}

export function legacyDigestAdmitted(
  now: Date = new Date(),
  windowEndsAt: Date | null = legacyDigestWindowEnd(),
): boolean {
  return legacyPlaintextAdmitted(windowEndsAt, now);
}

/** Pre-FR-005 digest: HMAC under the raw root. Verification-only, windowed. */
function legacyDigest(
  purpose: DigestKeyPurpose,
  parts: readonly string[],
  encoding: DigestEncoding,
): string {
  return hmacParts(readRoot(purpose), parts, encoding);
}

/**
 * Digests a stored value may equal: the purpose-key digest first, then the
 * legacy raw-root digest only while the bounded window is open. Lookups by
 * digest use `{ in: candidates }`; writers always use `purposeDigest`.
 */
export function purposeDigestCandidates(
  purpose: DigestKeyPurpose,
  parts: readonly string[],
  encoding: DigestEncoding = 'hex',
  now: Date = new Date(),
  windowEndsAt: Date | null = legacyDigestWindowEnd(),
): string[] {
  const current = purposeDigest(purpose, parts, encoding);
  if (!legacyDigestAdmitted(now, windowEndsAt)) return [current];
  return [current, legacyDigest(purpose, parts, encoding)];
}

function safeEqualText(left: string, right: string): boolean {
  const a = Buffer.from(left, 'utf8');
  const b = Buffer.from(right, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Constant-time match of a stored digest against every admitted candidate. */
export function matchesPurposeDigest(
  purpose: DigestKeyPurpose,
  stored: string,
  parts: readonly string[],
  encoding: DigestEncoding = 'hex',
  now: Date = new Date(),
  windowEndsAt: Date | null = legacyDigestWindowEnd(),
): boolean {
  if (typeof stored !== 'string' || !stored) return false;
  let matched = false;
  for (const candidate of purposeDigestCandidates(
    purpose,
    parts,
    encoding,
    now,
    windowEndsAt,
  ))
    matched = safeEqualText(stored, candidate) || matched;
  return matched;
}

/** Feature 80 KEY_PURPOSES class each digest purpose belongs to. */
export const DIGEST_PURPOSE_CLASS: Readonly<
  Record<DigestKeyPurpose, KeyBinding['purpose']>
> = Object.freeze({
  PASSKEY_DIGEST: 'PASSKEY_MATERIAL',
  INVITATION_TOKEN: 'TOKEN_SIGNING',
  INVITATION_CONTACT: 'TOKEN_SIGNING',
  ONBOARDING_OTP: 'TOKEN_SIGNING',
  GRADE_REVIVAL_CAPABILITY: 'TOKEN_SIGNING',
  LIST_CURSOR: 'TOKEN_SIGNING',
});

/** 12-hex fingerprint of a purpose's DERIVED key; never key material. */
export function purposeKeyFingerprint(purpose: DigestKeyPurpose): string {
  return createHash('sha256')
    .update(purposeKey(purpose))
    .digest('hex')
    .slice(0, 12);
}

/**
 * FR-005 gate input: one binding per purpose, fingerprinted by the derived
 * key, so checkPurposeSeparation sees which secret roots each purpose (never
 * provider JWT material). Distinctness across digest purposes that share a
 * catalogue class is proved by `purposeKeyFingerprint` directly.
 */
export function purposeKeyBindings(): KeyBinding[] {
  return DIGEST_KEY_PURPOSES.map((purpose) => ({
    purpose: DIGEST_PURPOSE_CLASS[purpose],
    root_fingerprint: purposeKeyFingerprint(purpose),
    root_secret_name: PURPOSE_KEY_ROOT_SECRET,
  }));
}
