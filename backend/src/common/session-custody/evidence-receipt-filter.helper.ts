/**
 * BPA-SESSION-CUSTODY - receipt secret filter (FR-007, US-34.3, Edge Cases).
 *
 * The receipt writer REJECTS (never redacts-and-continues) any field whose
 * shape matches a token, hash or secret, or that contains a planted canary.
 * Only keys ending in `_digest` may carry a hash, and only in the exact
 * `sha256:<64 hex>` form the writer itself computes.
 *
 * Pure: no I/O. Spec: features/feature-34-session-custody.md (FR-007, SC-002).
 */
import { createHash } from 'node:crypto';

const SECRET_SHAPES: readonly { readonly name: string; readonly re: RegExp }[] =
  [
    { name: 'bcrypt_hash', re: /\$2[abxy]?\$\d{2}\$/ },
    { name: 'argon2_hash', re: /\$argon2(id|i|d)\$/ },
    { name: 'crypt_hash', re: /\$(1|5|6)\$[^$]{1,16}\$/ },
    { name: 'jwt', re: /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/ },
    { name: 'bearer', re: /\bbearer\s+[A-Za-z0-9._~+/-]{12,}/i },
    { name: 'long_hex', re: /\b[0-9a-f]{32,}\b/i },
    { name: 'base32_otp_secret', re: /\b[A-Z2-7]{16,}={0,6}\b/ },
    { name: 'long_base64', re: /[A-Za-z0-9+/_-]{40,}={0,2}/ },
    { name: 'otpauth_uri', re: /otpauth:\/\//i },
  ];

const DIGEST_VALUE = /^sha256:[0-9a-f]{64}$/;

export interface ReceiptSecretFinding {
  /** JSON path of the offending field; never the value. */
  readonly path: string;
  readonly shape: string;
}

export class ReceiptSecretRefusedError extends Error {
  constructor(readonly findings: readonly ReceiptSecretFinding[]) {
    super(
      `Receipt refused: ${findings.length} secret-shaped field(s) at ${findings
        .map((f) => f.path)
        .join(', ')}`,
    );
    this.name = 'ReceiptSecretRefusedError';
  }
}

function scanString(
  path: string,
  key: string,
  value: string,
  canaries: readonly string[],
  out: ReceiptSecretFinding[],
) {
  if (canaries.some((c) => c.length > 0 && value.includes(c))) {
    out.push({ path, shape: 'canary' });
    return;
  }
  if (key.endsWith('_digest') && DIGEST_VALUE.test(value)) return;
  const hit = SECRET_SHAPES.find((s) => s.re.test(value));
  if (hit) out.push({ path, shape: hit.name });
}

function walk(
  node: unknown,
  path: string,
  key: string,
  canaries: readonly string[],
  out: ReceiptSecretFinding[],
) {
  if (typeof node === 'string') {
    scanString(path, key, node, canaries, out);
  } else if (Array.isArray(node)) {
    node.forEach((v, i) => walk(v, `${path}[${i}]`, key, canaries, out));
  } else if (typeof node === 'object' && node !== null) {
    for (const [k, v] of Object.entries(node)) {
      // A key itself may smuggle a value.
      scanString(`${path}.<key>`, '', k, canaries, out);
      walk(v, `${path}.${k}`, k, canaries, out);
    }
  }
}

export function findSecretShapedFields(
  receipt: unknown,
  canaries: readonly string[] = [],
): ReceiptSecretFinding[] {
  const out: ReceiptSecretFinding[] = [];
  walk(receipt, '$', '', canaries, out);
  return out;
}

/** Throws ReceiptSecretRefusedError; never returns a redacted copy. */
export function assertReceiptHasNoSecret(
  receipt: unknown,
  canaries: readonly string[] = [],
): void {
  const findings = findSecretShapedFields(receipt, canaries);
  if (findings.length > 0) throw new ReceiptSecretRefusedError(findings);
}

/** Canonical JSON (sorted keys) so equal receipts have equal digests. */
export function canonicalJson(node: unknown): string {
  if (Array.isArray(node)) return `[${node.map(canonicalJson).join(',')}]`;
  if (typeof node === 'object' && node !== null) {
    const entries = Object.entries(node as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries
      .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`)
      .join(',')}}`;
  }
  return JSON.stringify(node);
}

export function receiptDigest(receipt: unknown): string {
  return `sha256:${createHash('sha256').update(canonicalJson(receipt)).digest('hex')}`;
}
