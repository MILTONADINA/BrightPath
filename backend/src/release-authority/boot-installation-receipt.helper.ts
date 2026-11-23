/**
 * ADR-007 "Boot-installation receipt contract" BR-7..BR-17 as settled by the
 * CTO decisions D-AC12-1..8 (RELEASE-AUTH-AC-012). Pure verification of
 * `brightpath.release-boot-installation-receipt.v1` after `verifyBootPolicy`
 * has passed. Every defect is reported with a dedicated `BOOT_RECEIPT_*`
 * finding (D-AC12-7). The signature is checked ONLY against the separately
 * installed root public key (D-AC12-1); the policy may corroborate that key
 * but can never authenticate itself. The durable anti-rollback record
 * (D-AC12-5) is consulted by the installation store, not here.
 */
import {
  rootSignatureFindings,
  type InstalledRootKey,
} from './boot-installation-signer.helper';
import type { BootObservation } from './boot-policy-verifier.helper';
import { parseEnvelope } from './manifest-admission.helper';
import {
  isDigest,
  isIdentifier,
  sha256Digest,
  signingPayload,
} from './release-authority-canonical.helper';
import {
  deploymentTargetKey,
  type BootPolicy,
} from './release-authority.types';

export const BOOT_INSTALLATION_RECEIPT_SCHEMA =
  'brightpath.release-boot-installation-receipt.v1';

/** The contract's nine fields in order, then D-AC12-8's idempotency key. No expires_at (D-AC12-3). */
export const BOOT_INSTALLATION_RECEIPT_KEYS = [
  'schema',
  'boot_policy_digest',
  'verifier_digest',
  'build_provenance_digest',
  'target_key',
  'root_key_id',
  'owner_ref',
  'issued_at',
  'anti_rollback_version',
  'idempotency_key',
] as const;

const RFC3339_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/;
const ENVELOPE_CODES: Readonly<Record<string, string>> = {
  MANIFEST_DUPLICATE_KEY: 'BOOT_RECEIPT_DUPLICATE_KEY',
  MANIFEST_UNPARSEABLE: 'BOOT_RECEIPT_UNPARSEABLE',
  SCHEMA_UNKNOWN: 'BOOT_RECEIPT_SCHEMA_UNKNOWN',
  SIGNATURES_INVALID: 'BOOT_RECEIPT_SIGNATURES_INVALID',
};

export type { InstalledRootKey };

export interface BootReceiptContext {
  policy: BootPolicy;
  policy_digest: string;
  anchor_digest: string;
  observation: BootObservation;
  root: InstalledRootKey;
  /** Local clock reading in ms; the observed skew bounds the authoritative clock. */
  now_ms: number;
}

/** What the durable installation record binds (D-AC12-5, D-AC12-8). */
export interface BootInstallationCandidate {
  target_key: string;
  anti_rollback_version: number;
  idempotency_key: string;
  receipt_digest: string;
  boot_policy_digest: string;
  root_key_id: string;
}

export type BootReceiptVerdict =
  | { ok: true; candidate: BootInstallationCandidate }
  | { ok: false; findings: string[] };

export function verifyBootInstallationReceipt(
  bytes: string,
  ctx: BootReceiptContext,
): BootReceiptVerdict {
  const env = parseEnvelope(
    bytes,
    BOOT_INSTALLATION_RECEIPT_KEYS,
    BOOT_INSTALLATION_RECEIPT_SCHEMA,
  );
  if (!env.ok) {
    return {
      ok: false,
      findings: env.findings.map(
        (f) => ENVELOPE_CODES[f] ?? `BOOT_RECEIPT_SHAPE_INVALID:${f}`,
      ),
    };
  }
  const b = env.body;
  const f = [
    ...bindingFindings(b, ctx),
    ...rootSignatureFindings(
      b,
      env.signatures,
      ctx,
      signingPayload(BOOT_INSTALLATION_RECEIPT_SCHEMA, b),
    ),
    ...timeFindings(b, ctx),
  ];
  if (f.length > 0) return { ok: false, findings: f };
  return {
    ok: true,
    candidate: {
      target_key: b.target_key as string,
      anti_rollback_version: b.anti_rollback_version as number,
      idempotency_key: b.idempotency_key as string,
      receipt_digest: sha256Digest(bytes),
      boot_policy_digest: b.boot_policy_digest as string,
      root_key_id: b.root_key_id as string,
    },
  };
}

/** BR-9, BR-10 (D-AC12-4), BR-11, BR-13, BR-15 (policy half), D-AC12-8. */
function bindingFindings(
  b: Record<string, unknown>,
  ctx: BootReceiptContext,
): string[] {
  const { policy: p, observation: o } = ctx;
  const f: string[] = [];
  if (
    b.boot_policy_digest !== ctx.anchor_digest ||
    b.boot_policy_digest !== ctx.policy_digest
  )
    f.push('BOOT_RECEIPT_POLICY_DIGEST_MISMATCH');
  if (
    b.verifier_digest !== p.verifier_digest ||
    b.verifier_digest !== o.verifier_digest
  )
    f.push('BOOT_RECEIPT_VERIFIER_DIGEST_MISMATCH');
  if (!isDigest(o.build_provenance_digest))
    f.push('BOOT_RECEIPT_PROVENANCE_UNOBSERVED');
  else if (!isDigest(b.build_provenance_digest))
    f.push('BOOT_RECEIPT_PROVENANCE_DIGEST_INVALID');
  else if (b.build_provenance_digest !== o.build_provenance_digest)
    f.push('BOOT_RECEIPT_PROVENANCE_MISMATCH');
  const observedTarget = o.target ? deploymentTargetKey(o.target) : null;
  if (b.target_key !== observedTarget) f.push('BOOT_RECEIPT_WRONG_TARGET');
  const keyIds = new Set(p.keys.map((k) => k.key_id));
  if (
    !isIdentifier(b.owner_ref) ||
    keyIds.has(b.owner_ref) ||
    b.owner_ref === ctx.root.key_id
  )
    f.push('BOOT_RECEIPT_OWNER_REF_INVALID');
  if (
    !Number.isInteger(b.anti_rollback_version) ||
    b.anti_rollback_version !== p.policy_version
  )
    f.push('BOOT_RECEIPT_VERSION_MISMATCH');
  if (!isIdentifier(b.idempotency_key))
    f.push('BOOT_RECEIPT_IDEMPOTENCY_KEY_INVALID');
  return f;
}

/** BR-14: issued_at is the signing time only; never an expiry (D-AC12-3). */
function timeFindings(
  b: Record<string, unknown>,
  ctx: BootReceiptContext,
): string[] {
  const issued =
    typeof b.issued_at === 'string' && RFC3339_UTC.test(b.issued_at)
      ? Date.parse(b.issued_at)
      : NaN;
  if (Number.isNaN(issued)) return ['BOOT_RECEIPT_ISSUED_AT_INVALID'];
  const skew = ctx.observation.clock_skew_ms;
  if (!Number.isFinite(ctx.now_ms) || skew === null || !Number.isFinite(skew))
    return ['BOOT_RECEIPT_CLOCK_UNAVAILABLE'];
  // Earliest instant the authoritative clock may read, plus the policy's skew allowance.
  const latest = ctx.now_ms - Math.abs(skew) + ctx.policy.max_clock_skew_ms;
  return issued > latest ? ['BOOT_RECEIPT_ISSUED_IN_FUTURE'] : [];
}
