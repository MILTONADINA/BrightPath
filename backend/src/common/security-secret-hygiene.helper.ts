/**
 * Feature 80 secret hygiene (FR-007, FR-008, FR-010, FR-020, US-80.2). Pure.
 *
 * - Public build prefixes (`VITE_`, `NEXT_PUBLIC_`) are shipped to browsers,
 *   so no secret-shaped name may carry one.
 * - A canary build passes only when no canary value appears in any artifact
 *   or log sample, raw or in a common encoding.
 * - Secret values and their derivatives are redacted from log text.
 * - An inventory entry names purpose, environment, owner, consumers, rotation,
 *   revocation, break-glass and compromise recovery; values are never stored.
 */
import { createHash } from 'node:crypto';

export const PUBLIC_BUILD_PREFIXES = Object.freeze([
  'VITE_',
  'NEXT_PUBLIC_',
  'EXPO_PUBLIC_',
]);

/** Name fragments that mark a secret, matched on `_`-separated words. */
const SECRET_WORDS = Object.freeze([
  'SECRET',
  'PRIVATE',
  'PASSWORD',
  'PASSWD',
  'TOKEN',
  'ENCRYPTION',
  'SERVICE_ROLE',
  'SIGNING',
  'CREDENTIAL',
]);

/**
 * Publishable values that are public by the provider's contract. Each entry
 * is reviewed; adding one is a reviewed change, never a convenience.
 */
export const PUBLIC_PREFIX_ALLOWLIST = Object.freeze([
  'VITE_SUPABASE_ANON_KEY',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'VITE_STRIPE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY',
]);

export function isPublicPrefixed(name: string): boolean {
  return PUBLIC_BUILD_PREFIXES.some((p) => name.startsWith(p));
}

export function looksSecret(name: string): boolean {
  const upper = name.toUpperCase();
  if (SECRET_WORDS.some((w) => upper.includes(w))) return true;
  // `*_KEY` that is not a publishable/anon key is treated as secret.
  return (
    /(^|_)KEY$/.test(upper) && !/(ANON|PUBLISHABLE|PUBLIC)_KEY$/.test(upper)
  );
}

/** FR-007: every public-prefixed, secret-shaped name not on the allowlist. */
export function publicPrefixViolations(names: readonly string[]): string[] {
  return [...new Set(names)]
    .filter(
      (n) =>
        isPublicPrefixed(n) &&
        looksSecret(n) &&
        !PUBLIC_PREFIX_ALLOWLIST.includes(n),
    )
    .sort();
}

// ------------------------------------------------------------ canaries (FR-010)

export interface ScanSample {
  /** Artifact path or log name; reported, never the matched value. */
  source: string;
  content: string;
}

export interface CanaryResult {
  pass: boolean;
  scanned: number;
  leaks: Array<{ source: string; canary_index: number }>;
}

function encodings(value: string): string[] {
  const b64 = Buffer.from(value, 'utf8').toString('base64');
  return [
    value,
    b64.replace(/=+$/, ''),
    Buffer.from(value, 'utf8').toString('hex'),
    encodeURIComponent(value),
  ];
}

/** A zero-sample scan or an empty canary set is a failure, never a pass. */
export function scanForCanaries(
  samples: readonly ScanSample[],
  canaries: readonly string[],
): CanaryResult {
  const leaks: CanaryResult['leaks'] = [];
  const usable = canaries.filter((c) => c.length >= 16);
  if (
    samples.length === 0 ||
    usable.length === 0 ||
    usable.length !== canaries.length
  )
    return { pass: false, scanned: samples.length, leaks };
  usable.forEach((canary, index) => {
    const forms = encodings(canary);
    for (const s of samples)
      if (forms.some((f) => s.content.includes(f)))
        leaks.push({ source: s.source, canary_index: index });
  });
  return { pass: leaks.length === 0, scanned: samples.length, leaks };
}

// ----------------------------------------------------------- redaction (FR-020)

export const REDACTED = '[REDACTED]';

/** Shapes that are secrets wherever they appear in log text. */
const SECRET_SHAPES: readonly RegExp[] = [
  /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  /\bsk_(live|test)_[A-Za-z0-9]{8,}\b/g,
  /\bbp1\.A256GCM\.[A-Za-z0-9_-]{1,64}\.[A-Za-z0-9_-]+/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
];
/** Connection-string passwords keep the scheme and user, lose the password. */
const DSN_PASSWORD = /\b(postgres(?:ql)?:\/\/[^:\s/]+:)[^@\s]+@/gi;

/**
 * Redact known secret values (raw and encoded) and secret-shaped tokens. The
 * caller passes the configured secret values once at startup; nothing here
 * stores or logs them.
 */
export function redactSecrets(
  text: string,
  secretValues: readonly string[] = [],
): string {
  let out = text;
  for (const value of secretValues) {
    if (value.length < 8) continue;
    for (const form of encodings(value)) out = out.split(form).join(REDACTED);
  }
  out = out.replace(DSN_PASSWORD, (_m, head: string) => `${head}${REDACTED}@`);
  for (const shape of SECRET_SHAPES) out = out.replace(shape, REDACTED);
  return out;
}

// ---------------------------------------------------------- inventory (FR-008)

/** 12-hex fingerprint prefix: identifies a value without disclosing it. */
export function secretFingerprint(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex').slice(0, 12);
}

export const CUSTODY_CLASSES = ['REGENERABLE', 'NON_REGENERABLE'] as const;
export type CustodyClass = (typeof CUSTODY_CLASSES)[number];

/** SecretInventoryEntry (Key Entities). */
export interface SecretInventoryEntry {
  name: string;
  purpose: string;
  environment: string;
  owner: string;
  consumers: string[];
  store: string;
  custody_class: CustodyClass;
  rotation_procedure: string;
  revocation_procedure: string;
  break_glass: string;
  compromise_recovery: string;
  rotation_limit_days: number | null;
}

export const APPROVED_SECRET_STORES = Object.freeze([
  'VERCEL_ENV',
  'SUPABASE_SECRETS',
  'PROVIDER_CONSOLE',
  'GITHUB_ACTIONS_SECRETS',
]);

/** Every field is mandatory; an entry missing any of them is incomplete. */
export function inventoryEntryProblems(e: SecretInventoryEntry): string[] {
  const problems: string[] = [];
  const text: Array<keyof SecretInventoryEntry> = [
    'name',
    'purpose',
    'environment',
    'owner',
    'rotation_procedure',
    'revocation_procedure',
    'break_glass',
    'compromise_recovery',
  ];
  for (const k of text)
    if (typeof e[k] !== 'string' || !(e[k] as string).trim()) problems.push(k);
  if (!e.consumers.length) problems.push('consumers');
  if (!APPROVED_SECRET_STORES.includes(e.store)) problems.push('store');
  if (isPublicPrefixed(e.name)) problems.push('public_prefix');
  return problems;
}

/** A required secret must be inventoried; a missing entry is a gap. */
export function inventoryGaps(
  required: readonly string[],
  entries: readonly SecretInventoryEntry[],
): string[] {
  const names = new Set(entries.map((e) => e.name));
  return required.filter((r) => !names.has(r)).sort();
}
