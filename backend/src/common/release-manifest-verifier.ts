import { createHash, createPublicKey, verify } from 'crypto';
import type {
  ReleaseQuorumAction,
  ReleaseTrustRegistry,
} from './release-trust-registry';

/**
 * Strict, pure release-manifest verifier (BP-RELEASE-TRUST-001, feature 08
 * FR-005, BP-RELEASE-AC-006). No I/O: the pinned registry, the predecessor and
 * the provenance verdict are inputs the caller loads from trusted sources. A
 * name, commit, checksum, self-declared key in the manifest or a valid
 * signature by an unauthorized key proves nothing.
 */

export type ReleaseVerificationCode =
  | 'MANIFEST_INVALID'
  | 'KEY_UNKNOWN'
  | 'KEY_REVOKED'
  | 'KEY_EXPIRED'
  | 'SIGNATURE_INVALID'
  | 'QUORUM_INSUFFICIENT'
  | 'ENV_MISMATCH'
  | 'WINDOW_INVALID'
  | 'SEQUENCE_REPLAY'
  | 'ROLLBACK_UNAUTHORIZED'
  | 'PROVENANCE_BROKEN';

export interface ReleaseSignature {
  readonly key_id: string;
  readonly algorithm: string;
  /** Base64 Ed25519 signature over the exact payload bytes. */
  readonly signature: string;
}

/** Profile bindings a manifest must carry to activate (BP-BLUEPRINT-0334-R02-AC-001). */
export const REQUIRED_PROFILE_BINDINGS = [
  'jurisdiction',
  'institution',
  'locale',
  'device',
  'identity',
  'provider',
  'journey_data_owner',
] as const;

const REQUIRED_DIGESTS = [
  'artifact_set_digest',
  'operation_catalogue_digest',
  'dependency_graph_digest',
  'configuration_digest',
  'evidence_digest',
] as const;

export interface ReleaseManifestBody {
  schema_version: 1;
  manifest_id: string;
  sequence: number;
  predecessor_digest: string | null;
  not_before: string;
  not_after: string;
  target_environment: string;
  cohort_key: string;
  profile: {
    profile_key: string;
    version: number;
    bindings: Record<(typeof REQUIRED_PROFILE_BINDINGS)[number], string>;
  };
  artifact_set_digest: string;
  operation_catalogue_digest: string;
  dependency_graph_digest: string;
  configuration_digest: string;
  evidence_digest: string;
  issuer: string;
  provenance: { commit_sha: string; ci_run_ref: string };
  controls: {
    suspendable: true;
    revocable: true;
    rollback_to_digest: string | null;
  };
  enabled_operations: string[];
}

export interface ReleasePredecessor {
  readonly sequence: number;
  readonly digest: string;
}

export interface ReleaseVerificationContext {
  readonly environment: string;
  readonly now: Date;
  /** Highest admitted manifest for the environment, or null at first admission. */
  readonly predecessor: ReleasePredecessor | null;
  /** Verdict of the independent ancestry/CI check, never the signer's assertion. */
  readonly provenanceVerified: boolean;
}

export type ReleaseVerificationResult =
  | { ok: true; manifest: ReleaseManifestBody; digest: string }
  | { ok: false; code: ReleaseVerificationCode };

const SHA256_HEX = /^[0-9a-f]{64}$/;
const COMMIT_SHA = /^[0-9a-f]{40}$/;

export function sha256Hex(bytes: string): string {
  return createHash('sha256').update(bytes, 'utf8').digest('hex');
}

function isNonEmpty(value: unknown, max = 256): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max;
}

function isInstant(value: unknown): value is string {
  return isNonEmpty(value, 64) && !Number.isNaN(Date.parse(value));
}

/** Shape check: every binding FR-005 names must be present; nothing is defaulted. */
export function parseManifest(bytes: string): ReleaseManifestBody | null {
  let raw: unknown;
  try {
    raw = JSON.parse(bytes);
  } catch {
    return null;
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw))
    return null;
  const m = raw as Record<string, unknown>;
  if (m.schema_version !== 1 || !isNonEmpty(m.manifest_id, 128)) return null;
  if (!Number.isSafeInteger(m.sequence) || (m.sequence as number) < 1)
    return null;
  if (
    m.predecessor_digest !== null &&
    (typeof m.predecessor_digest !== 'string' ||
      !SHA256_HEX.test(m.predecessor_digest))
  )
    return null;
  if (!isInstant(m.not_before) || !isInstant(m.not_after)) return null;
  if (Date.parse(m.not_after) <= Date.parse(m.not_before)) return null;
  if (!isNonEmpty(m.target_environment, 64) || !isNonEmpty(m.cohort_key, 64))
    return null;
  for (const key of REQUIRED_DIGESTS) {
    if (!SHA256_HEX.test(String(m[key]))) return null;
  }
  if (!isNonEmpty(m.issuer)) return null;
  const profile = m.profile as ReleaseManifestBody['profile'] | undefined;
  if (!profile || !isNonEmpty(profile.profile_key, 64)) return null;
  if (!Number.isSafeInteger(profile.version) || profile.version < 1)
    return null;
  const bindings = (profile.bindings ?? {}) as Record<string, unknown>;
  if (!REQUIRED_PROFILE_BINDINGS.every((b) => isNonEmpty(bindings[b])))
    return null;
  const provenance = m.provenance as
    ReleaseManifestBody['provenance'] | undefined;
  if (!provenance || !COMMIT_SHA.test(String(provenance.commit_sha)))
    return null;
  if (!isNonEmpty(provenance.ci_run_ref)) return null;
  const controls = m.controls as ReleaseManifestBody['controls'] | undefined;
  if (!controls || controls.suspendable !== true || controls.revocable !== true)
    return null;
  if (
    controls.rollback_to_digest !== null &&
    !SHA256_HEX.test(String(controls.rollback_to_digest))
  )
    return null;
  const ops = m.enabled_operations;
  if (!Array.isArray(ops) || !ops.every((op) => isNonEmpty(op, 128)))
    return null;
  if (new Set(ops).size !== ops.length) return null;
  return m as unknown as ReleaseManifestBody;
}

/**
 * Checks a signature set over `payload` against the pinned registry for one
 * protected action. Any unknown, revoked, expired or invalid signature denies;
 * a key listed twice is a conflicting quorum; only distinct keys holding the
 * action's role count toward the threshold.
 */
export function verifyQuorum(
  payload: string,
  signatures: readonly ReleaseSignature[],
  registry: ReleaseTrustRegistry,
  action: ReleaseQuorumAction,
  now: Date,
): ReleaseVerificationCode | null {
  const rule = registry.quorum[action];
  if (!rule || !Number.isSafeInteger(rule.threshold) || rule.threshold < 1)
    return 'QUORUM_INSUFFICIENT';
  const seen = new Set<string>();
  let counted = 0;
  for (const sig of signatures) {
    if (seen.has(sig.key_id)) return 'QUORUM_INSUFFICIENT';
    seen.add(sig.key_id);
    const key = registry.keys.find((k) => k.key_id === sig.key_id);
    if (!key) return 'KEY_UNKNOWN';
    const at = now.getTime();
    if (key.revoked_at !== null && Date.parse(key.revoked_at) <= at)
      return 'KEY_REVOKED';
    if (at < Date.parse(key.valid_from) || at >= Date.parse(key.valid_until))
      return 'KEY_EXPIRED';
    if (sig.algorithm !== key.algorithm) return 'SIGNATURE_INVALID';
    if (!signatureValid(payload, sig.signature, key.public_key_pem))
      return 'SIGNATURE_INVALID';
    if (key.roles.includes(rule.role)) counted += 1;
  }
  return counted >= rule.threshold ? null : 'QUORUM_INSUFFICIENT';
}

function signatureValid(
  payload: string,
  signatureB64: string,
  pem: string,
): boolean {
  try {
    const signature = Buffer.from(signatureB64, 'base64');
    if (signature.length !== 64) return false;
    return verify(
      null,
      Buffer.from(payload, 'utf8'),
      createPublicKey(pem),
      signature,
    );
  } catch {
    return false;
  }
}

/** Full admission verification of one manifest. Fails closed on the first defect. */
export function verifyReleaseManifest(
  bytes: string,
  signatures: readonly ReleaseSignature[],
  registry: ReleaseTrustRegistry,
  context: ReleaseVerificationContext,
): ReleaseVerificationResult {
  const manifest = parseManifest(bytes);
  if (!manifest) return { ok: false, code: 'MANIFEST_INVALID' };
  const rollback = manifest.controls.rollback_to_digest !== null;
  const quorum = verifyQuorum(
    bytes,
    signatures,
    registry,
    rollback ? 'ROLLBACK' : 'ADMIT',
    context.now,
  );
  if (quorum === 'QUORUM_INSUFFICIENT' && rollback)
    return { ok: false, code: 'ROLLBACK_UNAUTHORIZED' };
  if (quorum) return { ok: false, code: quorum };
  if (manifest.target_environment !== context.environment)
    return { ok: false, code: 'ENV_MISMATCH' };
  const at = context.now.getTime();
  if (
    at < Date.parse(manifest.not_before) ||
    at >= Date.parse(manifest.not_after)
  )
    return { ok: false, code: 'WINDOW_INVALID' };
  const pred = context.predecessor;
  const inSequence = pred
    ? manifest.sequence > pred.sequence &&
      manifest.predecessor_digest === pred.digest
    : manifest.predecessor_digest === null;
  if (!inSequence) return { ok: false, code: 'SEQUENCE_REPLAY' };
  if (!context.provenanceVerified)
    return { ok: false, code: 'PROVENANCE_BROKEN' };
  return { ok: true, manifest, digest: sha256Hex(bytes) };
}
