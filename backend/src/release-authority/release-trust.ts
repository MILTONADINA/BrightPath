import { KeyObject, createHash, createPublicKey, verify } from 'node:crypto';
import { parseCanonicalJsonBytes } from './canonical-json';
import type { OperationCatalogue } from './operation-catalogue';

/**
 * INV-AUTHZ-032 / ADR-007 §2 — the independently anchored boot policy and the
 * signature quorum it defines. A boot policy is accepted only when its exact
 * canonical bytes hash to a separately pinned digest; neither manifest can
 * declare a key, algorithm, role, quorum, environment or control-plane
 * operation. Private signing material never appears here.
 */
export const BOOT_POLICY_SCHEMA = 'brightpath.release.boot-policy/v1';
export const SIGNER_ROLES = [
  'boot-root',
  'release-approver',
  'emergency-disable',
  'build-attester',
] as const;
export type SignerRole = (typeof SIGNER_ROLES)[number];
export type QuorumAction = 'ADMIT_PROFILE';

export interface TrustedKey {
  readonly keyId: string;
  readonly roles: readonly SignerRole[];
  readonly notBefore: Date;
  readonly notAfter: Date;
  readonly revoked: boolean;
  readonly publicKey: KeyObject;
}

export interface VerifiedBootPolicy {
  readonly digest: string;
  readonly policyId: string;
  readonly environments: ReadonlyArray<{
    vercelEnv: string;
    projectId: string;
  }>;
  readonly acceptedManifestSchemas: readonly string[];
  readonly keys: ReadonlyMap<string, TrustedKey>;
  readonly quorum: Readonly<
    Record<QuorumAction, { role: SignerRole; threshold: number }>
  >;
  readonly controlPlaneOperations: ReadonlySet<string>;
}

export type BootPolicyState =
  | { readonly state: 'NO_TRUST_ROOT' }
  | { readonly state: 'VERIFIED'; readonly policy: VerifiedBootPolicy }
  | { readonly state: 'INVALID'; readonly reason: string };

/** The production boot-policy state until LB-10 provisions a trust root. */
export const NO_TRUST_ROOT: BootPolicyState = Object.freeze({
  state: 'NO_TRUST_ROOT' as const,
});

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');
const IDENTIFIER = /^[a-z0-9][a-z0-9._-]{2,63}$/;

type Json = Record<string, unknown>;
const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const hasKeys = (value: Json, keys: string[]) =>
  JSON.stringify(Object.keys(value).sort()) === JSON.stringify(keys);

export function sha256Digest(bytes: Buffer): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

export function isoInstant(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) || date.toISOString() !== value
    ? null
    : date;
}

function invalid(reason: string): BootPolicyState {
  return { state: 'INVALID', reason };
}

function parseKey(raw: unknown): TrustedKey | string {
  const keys = ['algorithm', 'key_id', 'not_after', 'not_before', 'public_key'];
  if (!isRecord(raw) || !hasKeys(raw, [...keys, 'revoked', 'roles'].sort())) {
    return 'a key has missing or unknown fields';
  }
  const material = Buffer.from(String(raw.public_key), 'base64');
  const notBefore = isoInstant(raw.not_before);
  const notAfter = isoInstant(raw.not_after);
  const roles = raw.roles;
  if (
    typeof raw.key_id !== 'string' ||
    !IDENTIFIER.test(raw.key_id) ||
    raw.algorithm !== 'ed25519' ||
    material.length !== 32 ||
    material.toString('base64') !== raw.public_key ||
    typeof raw.revoked !== 'boolean' ||
    !Array.isArray(roles) ||
    roles.length === 0 ||
    new Set(roles).size !== roles.length ||
    !roles.every((role) => SIGNER_ROLES.includes(role as SignerRole)) ||
    !notBefore ||
    !notAfter ||
    notBefore >= notAfter
  ) {
    return `key ${String(raw.key_id)} is malformed`;
  }
  return {
    keyId: raw.key_id,
    roles: roles as SignerRole[],
    notBefore,
    notAfter,
    revoked: raw.revoked,
    publicKey: createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, material]),
      format: 'der',
      type: 'spki',
    }),
  };
}

/** Verify boot-policy bytes against an independently pinned digest. */
export function verifyBootPolicy(
  bytes: Buffer,
  pinnedDigest: string,
  catalogue: OperationCatalogue,
): BootPolicyState {
  const digest = sha256Digest(bytes);
  if (digest !== pinnedDigest) return invalid('digest does not match the pin');
  const parsed = parseCanonicalJsonBytes(bytes);
  if (!parsed.ok) return invalid('bytes are not canonical JSON');
  const root = parsed.value;
  const rootKeys = [
    'accepted_manifest_schemas',
    'control_plane_operations',
    'environments',
    'keys',
    'policy_id',
    'quorum',
    'schema',
  ];
  if (!isRecord(root) || !hasKeys(root, rootKeys)) {
    return invalid('missing or unknown top-level fields');
  }
  if (
    root.schema !== BOOT_POLICY_SCHEMA ||
    typeof root.policy_id !== 'string'
  ) {
    return invalid('unsupported schema or policy identity');
  }
  const environments = root.environments;
  if (
    !Array.isArray(environments) ||
    environments.length === 0 ||
    !environments.every(
      (env) =>
        isRecord(env) &&
        hasKeys(env, ['project_id', 'vercel_env']) &&
        typeof env.vercel_env === 'string' &&
        typeof env.project_id === 'string' &&
        env.project_id.length > 0,
    )
  ) {
    return invalid('environments are malformed');
  }
  const schemas = root.accepted_manifest_schemas;
  if (
    !Array.isArray(schemas) ||
    schemas.length === 0 ||
    !schemas.every((schema) => typeof schema === 'string')
  ) {
    return invalid('accepted manifest schemas are malformed');
  }
  if (!Array.isArray(root.keys) || root.keys.length === 0) {
    return invalid('no trusted keys');
  }
  const keys = new Map<string, TrustedKey>();
  for (const raw of root.keys) {
    const key = parseKey(raw);
    if (typeof key === 'string') return invalid(key);
    if (keys.has(key.keyId)) return invalid(`duplicate key ${key.keyId}`);
    keys.set(key.keyId, key);
  }
  const rule = isRecord(root.quorum) ? root.quorum.ADMIT_PROFILE : undefined;
  if (
    !isRecord(root.quorum) ||
    !hasKeys(root.quorum, ['ADMIT_PROFILE']) ||
    !isRecord(rule) ||
    !hasKeys(rule, ['role', 'threshold']) ||
    rule.role !== 'release-approver' ||
    !Number.isSafeInteger(rule.threshold) ||
    (rule.threshold as number) < 1 ||
    (rule.threshold as number) >
      [...keys.values()].filter((key) => key.roles.includes('release-approver'))
        .length
  ) {
    return invalid('quorum is malformed or unsatisfiable');
  }
  const controlPlane = root.control_plane_operations;
  if (
    !Array.isArray(controlPlane) ||
    !controlPlane.every(
      (id) =>
        typeof id === 'string' &&
        catalogue.entries.get(id)?.auth === 'RELEASE_PROBE',
    )
  ) {
    return invalid('control-plane operations must be catalogued probes');
  }
  return {
    state: 'VERIFIED',
    policy: {
      digest,
      policyId: root.policy_id,
      environments: environments.map((env: Json) => ({
        vercelEnv: env.vercel_env as string,
        projectId: env.project_id as string,
      })),
      acceptedManifestSchemas: schemas,
      keys,
      quorum: {
        ADMIT_PROFILE: {
          role: 'release-approver',
          threshold: rule.threshold as number,
        },
      },
      controlPlaneOperations: new Set(controlPlane as string[]),
    },
  };
}

export type QuorumFindingCode =
  | 'SIGNATURES_MALFORMED'
  | 'UNKNOWN_KEY'
  | 'KEY_REVOKED'
  | 'KEY_NOT_VALID_AT_TIME'
  | 'ROLE_NOT_AUTHORIZED'
  | 'SIGNATURE_INVALID'
  | 'DUPLICATE_SIGNER'
  | 'QUORUM_NOT_MET';

/** Count distinct, valid, role-authorized signatures over the exact message. */
export function verifyQuorum(
  message: Buffer,
  signatures: unknown,
  policy: VerifiedBootPolicy,
  action: QuorumAction,
  at: Date,
): QuorumFindingCode[] {
  if (!Array.isArray(signatures) || signatures.length === 0) {
    return ['SIGNATURES_MALFORMED', 'QUORUM_NOT_MET'];
  }
  const rule = policy.quorum[action];
  const findings = new Set<QuorumFindingCode>();
  const valid = new Set<string>();
  const seen = new Set<string>();
  for (const raw of signatures) {
    if (
      !isRecord(raw) ||
      !hasKeys(raw, ['key_id', 'role', 'signature']) ||
      typeof raw.key_id !== 'string' ||
      typeof raw.signature !== 'string'
    ) {
      findings.add('SIGNATURES_MALFORMED');
      continue;
    }
    if (seen.has(raw.key_id)) findings.add('DUPLICATE_SIGNER');
    seen.add(raw.key_id);
    const key = policy.keys.get(raw.key_id);
    const signature = Buffer.from(raw.signature, 'base64');
    if (!key) findings.add('UNKNOWN_KEY');
    else if (key.revoked) findings.add('KEY_REVOKED');
    else if (at < key.notBefore || at >= key.notAfter) {
      findings.add('KEY_NOT_VALID_AT_TIME');
    } else if (raw.role !== rule.role || !key.roles.includes(rule.role)) {
      findings.add('ROLE_NOT_AUTHORIZED');
    } else if (
      signature.length !== 64 ||
      !verify(null, message, key.publicKey, signature)
    ) {
      findings.add('SIGNATURE_INVALID');
    } else {
      valid.add(key.keyId);
    }
  }
  if (valid.size < rule.threshold) findings.add('QUORUM_NOT_MET');
  return [...findings];
}
