/**
 * ADR-007 section 2 / RELEASE-AUTH-AC-002 / RELEASE-AUTH-AC-005 (INV-AUTHZ-040).
 *
 * Strict verifier for the independently anchored boot-policy bundle. The
 * anchor digest is installed through the owner-controlled protected path and
 * is NEVER read from either manifest; the exact policy bytes must hash to it.
 * The policy must then bind the observed verifier, manifest schemas, this
 * deployment target (host-neutral), the exact eight-component TCB with
 * matching content addresses, the closed control-plane operation list and an
 * in-bounds clock. Every defect is reported; any defect fails closed.
 */
import {
  closedShapeFindings,
  deploymentTargetFindings,
  ed25519PublicKey,
  hasDuplicateJsonKeys,
  isDigest,
  isIdentifier,
  isPlainObject,
  sameTarget,
  sha256Digest,
} from './release-authority-canonical.helper';
import {
  RELEASE_AUTHORITY_ACTION_ROLES,
  RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS,
  RELEASE_AUTHORITY_TCB,
  type BootPolicy,
  type DeploymentTarget,
  type QuorumAction,
  type ReleaseAuthorityTcbComponent,
  type SignerRole,
} from './release-authority.types';

export const BOOT_POLICY_SCHEMA = 'brightpath.release-boot-policy.v1';

const POLICY_KEYS = [
  'schema',
  'policy_version',
  'verifier_digest',
  'manifest_schema_digests',
  'keys',
  'quorum',
  'key_registry_root',
  'recovery_root',
  'deployment_targets',
  'max_clock_skew_ms',
  'tcb_components',
  'control_plane_operations',
] as const;
const KEY_KEYS = [
  'key_id',
  'algorithm',
  'public_key',
  'roles',
  'revoked',
] as const;
const ROLES: readonly SignerRole[] = [
  'ARTIFACT_SIGNER',
  'PROFILE_SIGNER',
  'OWNER_APPROVER',
  'RECOVERY_ROOT',
];
const QUORUM_ACTIONS: readonly QuorumAction[] = [
  'ADMIT_ARTIFACT',
  'ADMIT_PROFILE',
  'APPROVE_WIDENING',
];
/**
 * OWNER-RELEASE-001 item 1: one human signer. Two keys held by one person are
 * not two approvals, so a threshold above 1 is refused rather than presented
 * as a quorum; 2-of-N arrives only with a new policy schema for a second human.
 */
const MAX_THRESHOLD = 1;

/** What this running artifact observes about itself (the identity probe). */
export interface BootObservation {
  verifier_digest: string;
  schema_digests: { artifact: string; profile: string };
  target: DeploymentTarget | null;
  tcb_digests: Partial<Record<ReleaseAuthorityTcbComponent, string | null>>;
  catalogue_ids: ReadonlySet<string>;
  /** |authoritative clock - local clock|; null when the clock is unreadable. */
  clock_skew_ms: number | null;
  /**
   * D-AC12-4: independently observed digest of the reviewed source/build
   * receipt for this running artifact (a TCB component 3 refinement); null
   * when unobserved. Never taken from a policy or manifest.
   */
  build_provenance_digest: string | null;
}

export type BootPolicyVerdict =
  | { ok: true; policy: BootPolicy; policy_digest: string }
  | { ok: false; findings: string[] };

export function verifyBootPolicy(
  bytes: string | null,
  anchorDigest: string | null,
  observed: BootObservation | null,
): BootPolicyVerdict {
  if (bytes === null || anchorDigest === null || observed === null) {
    return { ok: false, findings: ['BOOT_POLICY_NOT_INSTALLED'] };
  }
  const digest = sha256Digest(bytes);
  if (!isDigest(anchorDigest) || digest !== anchorDigest) {
    return { ok: false, findings: ['BOOT_POLICY_ANCHOR_MISMATCH'] };
  }
  if (hasDuplicateJsonKeys(bytes))
    return { ok: false, findings: ['BOOT_POLICY_DUPLICATE_KEY'] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(bytes);
  } catch {
    return { ok: false, findings: ['BOOT_POLICY_UNPARSEABLE'] };
  }
  const findings = closedShapeFindings(parsed, POLICY_KEYS, 'policy');
  if (findings.length > 0) return { ok: false, findings };
  const policy = parsed as BootPolicy;
  findings.push(...identityFindings(policy, observed));
  findings.push(...keyFindings(policy));
  findings.push(...tcbFindings(policy, observed));
  findings.push(...controlPlaneFindings(policy, observed));
  return findings.length === 0
    ? { ok: true, policy, policy_digest: digest }
    : { ok: false, findings };
}

function identityFindings(p: BootPolicy, o: BootObservation): string[] {
  const f: string[] = [];
  if (p.schema !== BOOT_POLICY_SCHEMA) f.push('SCHEMA_UNKNOWN');
  if (!Number.isInteger(p.policy_version) || p.policy_version < 1)
    f.push('POLICY_VERSION_INVALID');
  if (!isIdentifier(p.key_registry_root)) f.push('KEY_REGISTRY_ROOT_INVALID');
  if (!isIdentifier(p.recovery_root)) f.push('RECOVERY_ROOT_INVALID');
  if (p.verifier_digest !== o.verifier_digest)
    f.push('VERIFIER_DIGEST_MISMATCH');
  const schemas = p.manifest_schema_digests;
  if (
    closedShapeFindings(schemas, ['artifact', 'profile'], 'schemas').length >
      0 ||
    schemas.artifact !== o.schema_digests.artifact ||
    schemas.profile !== o.schema_digests.profile
  ) {
    f.push('MANIFEST_SCHEMA_DIGEST_MISMATCH');
  }
  const targets = Array.isArray(p.deployment_targets)
    ? p.deployment_targets
    : [];
  if (targets.length === 0) f.push('DEPLOYMENT_TARGETS_EMPTY');
  targets.forEach((t, i) =>
    f.push(...deploymentTargetFindings(t, `deployment_targets[${i}]`)),
  );
  if (o.target === null) f.push('DEPLOYMENT_TARGET_UNKNOWN');
  else if (!targets.some((t) => isPlainObject(t) && sameTarget(t, o.target!))) {
    f.push('DEPLOYMENT_TARGET_NOT_BOUND');
  }
  const skew = p.max_clock_skew_ms;
  if (!Number.isInteger(skew) || skew < 0 || skew > 300_000)
    f.push('CLOCK_POLICY_INVALID');
  else if (o.clock_skew_ms === null || !Number.isFinite(o.clock_skew_ms))
    f.push('CLOCK_UNAVAILABLE');
  else if (Math.abs(o.clock_skew_ms) > skew) f.push('CLOCK_SKEW_EXCEEDED');
  return f;
}

function keyFindings(p: BootPolicy): string[] {
  const f: string[] = [];
  if (!Array.isArray(p.keys) || p.keys.length === 0) return ['KEYS_EMPTY'];
  const seen = new Set<string>();
  const material = new Set<string>();
  for (const [i, key] of p.keys.entries()) {
    const shape = closedShapeFindings(key, KEY_KEYS, `keys[${i}]`);
    if (shape.length > 0) {
      f.push(...shape);
      continue;
    }
    if (!isIdentifier(key.key_id) || seen.has(key.key_id))
      f.push(`KEY_ID_INVALID_OR_DUPLICATE:${i}`);
    seen.add(key.key_id);
    if (key.algorithm !== 'ed25519') f.push(`KEY_ALGORITHM_REFUSED:${i}`);
    // A private key, certificate or other material does not parse as an
    // Ed25519 SPKI public key and is refused.
    if (!ed25519PublicKey(key.public_key))
      f.push(`KEY_NOT_ED25519_PUBLIC:${i}`);
    // One public key under two ids would count one identity twice.
    if (material.has(key.public_key)) f.push(`KEY_MATERIAL_DUPLICATE:${i}`);
    material.add(key.public_key);
    if (
      !Array.isArray(key.roles) ||
      key.roles.length === 0 ||
      key.roles.some((r) => !ROLES.includes(r)) ||
      typeof key.revoked !== 'boolean'
    ) {
      f.push(`KEY_ROLES_INVALID:${i}`);
    }
  }
  if (closedShapeFindings(p.quorum, QUORUM_ACTIONS, 'quorum').length > 0) {
    return [...f, 'QUORUM_SHAPE_INVALID'];
  }
  for (const action of QUORUM_ACTIONS) {
    const rule = p.quorum[action];
    const holders = p.keys.filter(
      (k) =>
        isPlainObject(k) &&
        !k.revoked &&
        Array.isArray(k.roles) &&
        k.roles.includes(rule?.role),
    ).length;
    if (
      closedShapeFindings(rule, ['role', 'threshold'], 'quorum').length > 0 ||
      rule.role !== RELEASE_AUTHORITY_ACTION_ROLES[action] ||
      !Number.isInteger(rule.threshold) ||
      rule.threshold < 1 ||
      rule.threshold > MAX_THRESHOLD ||
      rule.threshold > holders
    ) {
      f.push(`QUORUM_UNSATISFIABLE:${action}`);
    }
  }
  return f;
}

function tcbFindings(p: BootPolicy, o: BootObservation): string[] {
  const listed = Array.isArray(p.tcb_components) ? p.tcb_components : [];
  const names = listed.map((c) => (isPlainObject(c) ? c.component : null));
  if (
    names.length !== RELEASE_AUTHORITY_TCB.length ||
    names.some((n, i) => n !== RELEASE_AUTHORITY_TCB[i])
  ) {
    return ['TCB_LIST_NOT_EXACT'];
  }
  const f: string[] = [];
  for (const c of listed) {
    if (!isDigest(c.digest)) f.push(`TCB_DIGEST_INVALID:${c.component}`);
    const seen = o.tcb_digests[c.component];
    if (seen === undefined || seen === null)
      f.push(`TCB_COMPONENT_MISSING:${c.component}`);
    else if (seen !== c.digest)
      f.push(`TCB_COMPONENT_CORRUPTED:${c.component}`);
  }
  return f;
}

function controlPlaneFindings(p: BootPolicy, o: BootObservation): string[] {
  const listed = Array.isArray(p.control_plane_operations)
    ? p.control_plane_operations
    : [];
  const fixed: readonly string[] = RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS;
  const f: string[] = [];
  if (
    listed.length !== fixed.length ||
    listed.some((op, i) => op !== fixed[i])
  ) {
    f.push('CONTROL_PLANE_LIST_NOT_EXACT');
  }
  for (const op of fixed)
    if (!o.catalogue_ids.has(op)) f.push(`CONTROL_PLANE_NOT_CATALOGUED:${op}`);
  return f;
}
