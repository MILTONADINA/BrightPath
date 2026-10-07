import { parseCanonicalJsonBytes } from './canonical-json';
import type { OperationCatalogue } from './operation-catalogue';
import type { OperationClassification } from './operation-classifications';
import {
  type OperationFinding,
  operationSetFindings,
} from './profile-manifest-operations';
import type { OperationContract } from './registry/operation-contracts';
import {
  type QuorumFindingCode,
  type VerifiedBootPolicy,
  isoInstant,
  sha256Digest,
  verifyQuorum,
} from './release-trust';

/**
 * INV-AUTHZ-032 / ADR-007 §4/§5 — signed profile-manifest admission. The
 * signature quorum is verified over a statement of the exact bytes' digest
 * before any field is trusted; the bytes must then be canonical and the
 * content must bind the deployed environment, project, commit and catalogue
 * digest. Admission is evidence, not activation: an admitted manifest still
 * needs a durable activation state before it can authorize anything.
 */
export const PROFILE_MANIFEST_SCHEMA = 'brightpath.release.profile-manifest/v1';
export const MANIFEST_SIGNATURE_DOMAIN =
  'brightpath.release.profile-manifest-digest.v1\n';
export const MAX_MANIFEST_BYTES = 1_048_576;

/**
 * The exact message each signer signs with pure Ed25519: the UTF-8 domain
 * line, then `sha256:` and the 64 lowercase hex digits of the exact manifest
 * bytes. It is 117 bytes whatever the manifest size, so a hardware token or a
 * KMS with a small message limit can sign it; binding rests on SHA-256.
 */
export function manifestSigningStatement(bytes: Buffer): Buffer {
  return Buffer.from(`${MANIFEST_SIGNATURE_DOMAIN}${sha256Digest(bytes)}`);
}

export interface DeploymentIdentity {
  readonly vercelEnv: string;
  readonly projectId: string;
  readonly commitSha: string;
}

export type ProfileSelector =
  | { readonly kind: 'COHORT_FREE' }
  | {
      readonly kind: 'COHORT';
      readonly cohortId: string;
      readonly revision: number;
    };

export interface AdmittedManifest {
  readonly digest: string;
  readonly manifestId: string;
  readonly sequence: number;
  readonly effectiveFrom: Date;
  readonly expiresAt: Date;
  readonly selector: ProfileSelector;
  readonly enabledOperations: ReadonlySet<string>;
}

export interface AdmissionContext {
  readonly policy: VerifiedBootPolicy;
  readonly catalogue: OperationCatalogue;
  readonly classifications: Readonly<Record<string, OperationClassification>>;
  readonly contracts: Readonly<Record<string, OperationContract>>;
  readonly deployment: DeploymentIdentity;
  readonly now: Date;
  readonly chain: ChainExpectation;
}

/**
 * The predecessor chain is verified when a manifest is first admitted. A row
 * re-read from the durable store (`RECORDED`) was chain-checked at admission
 * and is protected by the store's compare-and-swap; only its shape is rechecked.
 */
export type ChainExpectation =
  | { readonly kind: 'FIRST' }
  | {
      readonly kind: 'SUCCESSOR';
      readonly digest: string;
      readonly sequence: number;
    }
  | { readonly kind: 'RECORDED' };

export type AdmissionFindingCode =
  | QuorumFindingCode
  | OperationFinding['code']
  | 'ENVELOPE_MALFORMED'
  | 'MANIFEST_TOO_LARGE'
  | 'MANIFEST_NOT_CANONICAL'
  | 'SCHEMA_INVALID'
  | 'SCHEMA_NOT_ACCEPTED'
  | 'WRONG_ENVIRONMENT'
  | 'WRONG_COMMIT'
  | 'WRONG_CATALOGUE'
  | 'INVALID_WINDOW'
  | 'EXPIRED'
  | 'SEQUENCE_NOT_MONOTONIC'
  | 'PREDECESSOR_MISMATCH'
  | 'SELECTOR_INVALID';

export interface AdmissionFinding {
  readonly code: AdmissionFindingCode;
  readonly operation?: string;
}

export type AdmissionResult =
  | { readonly admitted: AdmittedManifest }
  | { readonly findings: readonly AdmissionFinding[] };

type Json = Record<string, unknown>;
const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const hasKeys = (value: Json, keys: string[]) =>
  JSON.stringify(Object.keys(value).sort()) === JSON.stringify(keys);
const fail = (...codes: AdmissionFindingCode[]): AdmissionResult => ({
  findings: codes.map((code) => ({ code })),
});

const MANIFEST_KEYS = [
  'deployment',
  'effective_from',
  'enabled_operations',
  'expires_at',
  'manifest_id',
  'predecessor_digest',
  'schema',
  'selector',
  'sequence',
];
const DEPLOYMENT_KEYS = [
  'catalogue_digest',
  'commit_sha',
  'project_id',
  'vercel_env',
];
const IDENTIFIER = /^[a-z0-9][a-z0-9._-]{2,63}$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;

function parseSelector(raw: unknown): ProfileSelector | null {
  if (!isRecord(raw)) return null;
  if (hasKeys(raw, ['kind']) && raw.kind === 'COHORT_FREE') {
    return { kind: 'COHORT_FREE' };
  }
  if (
    hasKeys(raw, ['cohort_id', 'kind', 'revision']) &&
    raw.kind === 'COHORT' &&
    typeof raw.cohort_id === 'string' &&
    IDENTIFIER.test(raw.cohort_id) &&
    Number.isSafeInteger(raw.revision) &&
    (raw.revision as number) >= 1
  ) {
    return {
      kind: 'COHORT',
      cohortId: raw.cohort_id,
      revision: raw.revision as number,
    };
  }
  return null;
}

/** Admit one signed manifest, or return every typed finding. */
export function admitProfileManifest(
  signed: unknown,
  context: AdmissionContext,
): AdmissionResult {
  if (
    !isRecord(signed) ||
    !hasKeys(signed, ['manifest', 'signatures']) ||
    typeof signed.manifest !== 'string'
  ) {
    return fail('ENVELOPE_MALFORMED');
  }
  const bytes = Buffer.from(signed.manifest, 'base64');
  if (bytes.toString('base64') !== signed.manifest) {
    return fail('ENVELOPE_MALFORMED');
  }
  if (bytes.length > MAX_MANIFEST_BYTES) return fail('MANIFEST_TOO_LARGE');
  const quorum = verifyQuorum(
    manifestSigningStatement(bytes),
    signed.signatures,
    context.policy,
    'ADMIT_PROFILE',
    context.now,
  );
  if (quorum.length > 0) return fail(...quorum);
  const parsed = parseCanonicalJsonBytes(bytes);
  if (!parsed.ok) return fail('MANIFEST_NOT_CANONICAL');
  const root = parsed.value;
  if (
    !isRecord(root) ||
    !hasKeys(root, MANIFEST_KEYS) ||
    typeof root.schema !== 'string' ||
    typeof root.manifest_id !== 'string' ||
    !IDENTIFIER.test(root.manifest_id) ||
    !isRecord(root.deployment) ||
    !hasKeys(root.deployment, DEPLOYMENT_KEYS)
  ) {
    return fail('SCHEMA_INVALID');
  }
  if (
    root.schema !== PROFILE_MANIFEST_SCHEMA ||
    !context.policy.acceptedManifestSchemas.includes(root.schema)
  ) {
    return fail('SCHEMA_NOT_ACCEPTED');
  }
  const findings: AdmissionFinding[] = [];
  const add = (code: AdmissionFindingCode) => findings.push({ code });
  const deployment = root.deployment;
  const environmentAllowed = context.policy.environments.some(
    (env) =>
      env.vercelEnv === deployment.vercel_env &&
      env.projectId === deployment.project_id,
  );
  if (
    !environmentAllowed ||
    deployment.vercel_env !== context.deployment.vercelEnv ||
    deployment.project_id !== context.deployment.projectId
  ) {
    add('WRONG_ENVIRONMENT');
  }
  if (deployment.commit_sha !== context.deployment.commitSha)
    add('WRONG_COMMIT');
  if (deployment.catalogue_digest !== context.catalogue.digest) {
    add('WRONG_CATALOGUE');
  }
  const effectiveFrom = isoInstant(root.effective_from);
  const expiresAt = isoInstant(root.expires_at);
  if (!effectiveFrom || !expiresAt || effectiveFrom >= expiresAt) {
    add('INVALID_WINDOW');
  } else if (context.now >= expiresAt) {
    add('EXPIRED');
  }
  const sequence = root.sequence;
  const chain = context.chain;
  if (
    !Number.isSafeInteger(sequence) ||
    (sequence as number) < 1 ||
    (chain.kind === 'FIRST' && sequence !== 1) ||
    (chain.kind === 'SUCCESSOR' && (sequence as number) <= chain.sequence)
  ) {
    add('SEQUENCE_NOT_MONOTONIC');
  }
  const predecessor = root.predecessor_digest;
  if (
    (chain.kind === 'FIRST' && predecessor !== null) ||
    (chain.kind === 'SUCCESSOR' && predecessor !== chain.digest) ||
    (chain.kind === 'RECORDED' &&
      predecessor !== null &&
      !(typeof predecessor === 'string' && DIGEST.test(predecessor)))
  ) {
    add('PREDECESSOR_MISMATCH');
  }
  const selector = parseSelector(root.selector);
  if (!selector) add('SELECTOR_INVALID');
  findings.push(
    ...operationSetFindings(root.enabled_operations, {
      catalogue: context.catalogue,
      classifications: context.classifications,
      contracts: context.contracts,
      controlPlaneOperations: context.policy.controlPlaneOperations,
    }),
  );
  if (findings.length > 0) return { findings };
  // Every null case above added a finding, so these narrowings are total.
  return {
    admitted: {
      digest: sha256Digest(bytes),
      manifestId: root.manifest_id,
      sequence: sequence as number,
      effectiveFrom: effectiveFrom as Date,
      expiresAt: expiresAt as Date,
      selector: selector as ProfileSelector,
      enabledOperations: new Set(root.enabled_operations as string[]),
    },
  };
}
