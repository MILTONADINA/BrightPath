import {
  selectProfileContract,
  type InstalledProfileContract,
} from './profile-contract-set.helper';
/**
 * ADR-007 sections 3-5 (INV-AUTHZ-041): signed artifact- and profile-manifest
 * schemas and admission. Admission is evidence production, never activation:
 * a candidate either fails with typed findings or yields an immutable,
 * content-addressed receipt; an admitted profile begins runtime life DISABLED.
 *
 * Trust comes only from the verified boot policy: a manifest cannot declare
 * keys, algorithms, quorum, verifier, schema, target or control-plane
 * operations (closed shapes refuse any extra field).
 */
import {
  isArtifactManifestBody,
  isProfileManifestBody,
} from './manifest-admission.helper-shape';
import { artifactBuildFindings } from './artifact-build-observation.helper';
import { catalogueDependencyFindings } from './profile-dependency-admission.helper';
import { withheldOperationFindings } from './withheld-operation-ids.projection';
import { PRE_PRINCIPAL_EXECUTION_IDS } from '../common/release-pre-principal-ids';
import {
  PROFILE_POLICY_SHAPES,
  profilePolicyDeclarationFindings,
  profilePolicyFindings,
} from './profile-policy-admission.helper';
import {
  PROFILE_DECLARATION_SHAPES,
  profileDeclarationFindings,
  profileEvidenceFindings,
} from './profile-evidence-admission.helper';
import {
  canonicalJson,
  closedShapeFindings,
  deploymentTargetFindings,
  ed25519PublicKey,
  hasDuplicateJsonKeys,
  isDigest,
  isIdentifier,
  isPlainObject,
  isStringArray,
  sameTarget,
  sha256Digest,
  signingPayload,
  verifyEd25519,
} from './release-authority-canonical.helper';
import {
  RELEASE_AUTHORITY_ACTION_ROLES,
  RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS,
  deploymentTargetKey,
  type AdmissionReceipt,
  type ArtifactManifestBody,
  type ArtifactBuildObservation,
  type BootPolicy,
  type DeploymentTarget,
  type ProfileManifestBody,
  type QuorumAction,
} from './release-authority.types';

export const ARTIFACT_MANIFEST_SCHEMA =
  'brightpath.release-artifact-manifest.v1';
export const PROFILE_MANIFEST_SCHEMA = 'brightpath.release-profile-manifest.v1';
const ENVELOPE_KEYS = ['body', 'signatures'] as const;
const SIGNATURE_KEYS = ['key_id', 'algorithm', 'signature'] as const;
const ARTIFACT_KEYS = [
  'schema',
  'artifact_manifest_id',
  'target',
  'catalogue_digest',
  'members',
  'client_contracts',
  'provenance_digest',
] as const;
const PROFILE_KEYS = [
  'schema',
  'profile_manifest_id',
  'artifact_manifest_digest',
  'predecessor_digest',
  'sequence',
  'effective_from',
  'effective_to',
  'target',
  'cohort',
  'enabled_operations',
  'stream_bounds',
  'dependencies',
  'evidence_digests',
  'evidence_bindings',
  'compatibility',
  'scope',
  'surface_channel',
  'credential_channels',
  'policy_limits',
  'abort_signals',
  'recovery_id',
] as const;

/** Compiled schema digests the boot policy must bind (RELEASE-AUTH-AC-002). */
export const ARTIFACT_MANIFEST_SCHEMA_DIGEST = sha256Digest(
  canonicalJson({
    schema: ARTIFACT_MANIFEST_SCHEMA,
    envelope: ENVELOPE_KEYS,
    body: ARTIFACT_KEYS,
    signature: SIGNATURE_KEYS,
  }),
);
export const PROFILE_MANIFEST_SCHEMA_DIGEST = sha256Digest(
  canonicalJson({
    schema: PROFILE_MANIFEST_SCHEMA,
    envelope: ENVELOPE_KEYS,
    body: PROFILE_KEYS,
    declarations: PROFILE_DECLARATION_SHAPES,
    policy: PROFILE_POLICY_SHAPES,
    signature: SIGNATURE_KEYS,
  }),
);

/** The checks each admission actually runs (receipts record nothing else). */
const ARTIFACT_CHECKS = [
  'SCHEMA',
  'TARGET',
  'CATALOGUE_DIGEST',
  'PROVENANCE',
  'CLIENT_CONTRACTS',
  'MEMBERS',
  'SIGNATURES',
  'QUORUM',
] as const;
const PROFILE_CHECKS = [
  'SCHEMA',
  'TARGET',
  'ARTIFACT_ADMITTED',
  'SEQUENCE',
  'PREDECESSOR',
  'WINDOW',
  'COHORT',
  'OPERATIONS',
  'STREAM_BOUNDS',
  'DEPENDENCIES',
  'EVIDENCE',
  'COMPATIBILITY',
  'TAGGED_SCOPE',
  'CREDENTIAL_CHANNELS',
  'POLICY_LIMITS',
  'ABORT_SIGNALS',
  'SIGNATURES',
  'QUORUM',
] as const;
export const PROFILE_BODY_KEYS: readonly string[] = PROFILE_KEYS;
export const ARTIFACT_BODY_KEYS: readonly string[] = ARTIFACT_KEYS;

export interface AdmissionContext {
  policy: BootPolicy;
  policy_digest: string;
  target: DeploymentTarget;
  catalogue_digest: string;
  catalogue_ids: ReadonlySet<string>;
  /** Trusted build-probe output; mandatory for artifact admission, not profiles. */
  observed_build?: ArtifactBuildObservation;
  /** Trusted evidence/catalogue projection, never taken from the candidate. */
  profile_contract?: InstalledProfileContract;
  now: Date;
}

export interface PriorProfile {
  manifest_digest: string;
  sequence: number;
}

export type AdmissionVerdict<B> =
  | { ok: true; body: B; receipt: AdmissionReceipt }
  | { ok: false; findings: string[] };

export function manifestDigest(body: unknown): string {
  return sha256Digest(canonicalJson(body));
}

export function admitArtifactManifest(
  bytes: string,
  ctx: AdmissionContext,
): AdmissionVerdict<ArtifactManifestBody> {
  const env = parseEnvelope(bytes, ARTIFACT_KEYS, ARTIFACT_MANIFEST_SCHEMA);
  if (!env.ok) return env;
  if (!isArtifactManifestBody(env.body)) {
    const findings: string[] = [];
    if (!isStringArray(env.body.client_contracts))
      findings.push('CLIENT_CONTRACTS_INVALID');
    if (
      !Array.isArray(env.body.members) ||
      env.body.members.some(
        (member) =>
          !isPlainObject(member) ||
          typeof member.kind !== 'string' ||
          typeof member.digest !== 'string',
      )
    ) {
      findings.push('MEMBERS_INVALID');
    }
    return {
      ok: false,
      findings: findings.length ? findings : ['ARTIFACT_BODY_INVALID'],
    };
  }
  const body = env.body;
  const f: string[] = [...deploymentTargetFindings(body.target, 'target')];
  if (!isIdentifier(body.artifact_manifest_id)) f.push('ARTIFACT_ID_INVALID');
  if (f.length === 0 && !sameTarget(body.target, ctx.target))
    f.push('WRONG_TARGET');
  if (body.catalogue_digest !== ctx.catalogue_digest)
    f.push('CATALOGUE_DIGEST_MISMATCH');
  if (!isDigest(body.provenance_digest)) f.push('PROVENANCE_DIGEST_INVALID');
  if (!isStringArray(body.client_contracts)) f.push('CLIENT_CONTRACTS_INVALID');
  const members = Array.isArray(body.members) ? body.members : [];
  const kinds = members.map((m) => (isPlainObject(m) ? m.kind : null));
  if (
    members.length === 0 ||
    new Set(kinds).size !== kinds.length ||
    members.some(
      (m, i) =>
        closedShapeFindings(m, ['kind', 'digest'], `m${i}`).length > 0 ||
        !isIdentifier(m.kind) ||
        !isDigest(m.digest),
    )
  ) {
    f.push('MEMBERS_INVALID');
  }
  f.push(...artifactBuildFindings(body, ctx.observed_build));
  return finish(
    'ARTIFACT',
    'ADMIT_ARTIFACT',
    env,
    body,
    f,
    ctx,
    null,
    null,
    ARTIFACT_CHECKS,
  );
}

/**
 * `baseline` is the target's one admitted, non-terminal cohort-free profile
 * body, read by the store inside the admission transaction and re-verified
 * under the current boot policy; null when it is absent, ambiguous or does
 * not verify. A cohort candidate with no such baseline is refused.
 */
export function admitProfileManifest(
  bytes: string,
  ctx: AdmissionContext,
  admittedArtifactDigests: ReadonlySet<string>,
  prior: PriorProfile | null,
  baseline: ProfileManifestBody | null = null,
): AdmissionVerdict<ProfileManifestBody> {
  const env = parseEnvelope(bytes, PROFILE_KEYS, PROFILE_MANIFEST_SCHEMA);
  if (!env.ok) return env;
  const declarations = [
    ...profileDeclarationFindings(env.body),
    ...profilePolicyDeclarationFindings(env.body),
  ];
  if (declarations.length) return { ok: false, findings: declarations };
  if (!isProfileManifestBody(env.body)) {
    const findings: string[] = [];
    if (!isStringArray(env.body.evidence_digests))
      findings.push('EVIDENCE_DIGESTS_INVALID');
    if (!isStringArray(env.body.abort_signals))
      findings.push('ABORT_SIGNALS_INVALID');
    if (cohortFindings(env.body.cohort).length) findings.push('COHORT_INVALID');
    if (!isPlainObject(env.body.dependencies))
      findings.push('DEPENDENCIES_INVALID');
    else
      for (const [op, deps] of Object.entries(env.body.dependencies)) {
        if (!isStringArray(deps)) findings.push(`DEPENDENCIES_INVALID:${op}`);
      }
    if (!isPlainObject(env.body.stream_bounds))
      findings.push('STREAM_BOUNDS_INVALID');
    return {
      ok: false,
      findings: findings.length ? findings : ['PROFILE_BODY_INVALID'],
    };
  }
  const b = env.body;
  const f: string[] = [...deploymentTargetFindings(b.target, 'target')];
  if (!isIdentifier(b.profile_manifest_id) || !isIdentifier(b.recovery_id))
    f.push('IDENTIFIER_INVALID');
  if (f.length === 0 && !sameTarget(b.target, ctx.target))
    f.push('WRONG_TARGET');
  if (
    f.length === 0 &&
    b.scope.kind === 'PUBLICATION' &&
    !isTargetPublication(b)
  )
    f.push('PUBLICATION_SCOPE_NOT_TARGET_KEY');
  if (!admittedArtifactDigests.has(b.artifact_manifest_digest))
    f.push('ARTIFACT_NOT_ADMITTED');
  const cohort = cohortFindings(b.cohort);
  f.push(
    ...sequenceFindings(b, prior),
    ...windowFindings(b, ctx.now),
    ...cohort,
  );
  if (cohort.length === 0)
    f.push(...cohortBaselineFindings(b, baseline, ctx.now));
  f.push(...baselinePrePrincipalFindings(b));
  f.push(...operationFindings(b, ctx.catalogue_ids), ...streamBoundFindings(b));
  if (
    !isStringArray(b.evidence_digests) ||
    b.evidence_digests.some((d) => !isDigest(d))
  ) {
    f.push('EVIDENCE_DIGESTS_INVALID');
  }
  if (!isStringArray(b.abort_signals)) f.push('ABORT_SIGNALS_INVALID');
  const contract = selectProfileContract(ctx.profile_contract, b.scope);
  if (f.length === 0 && ctx.profile_contract && !contract)
    f.push('TAGGED_SCOPE_MISMATCH');
  // Admission must not turn a signed self-declaration into reviewed evidence.
  if (f.length === 0)
    f.push(
      ...profileEvidenceFindings(
        b,
        contract,
        ctx.catalogue_digest,
        ctx.now,
        baselinePublicationSet(b, baseline, ctx.now),
      ),
    );
  if (f.length === 0)
    f.push(...catalogueDependencyFindings(b, contract, ctx.catalogue_ids));
  if (f.length === 0) f.push(...profilePolicyFindings(b, contract));
  return finish(
    'PROFILE',
    'ADMIT_PROFILE',
    env,
    b,
    f,
    ctx,
    b.artifact_manifest_digest,
    b.sequence,
    PROFILE_CHECKS,
  );
}

export type Envelope =
  | { ok: true; body: Record<string, unknown>; signatures: unknown[] }
  | { ok: false; findings: string[] };

export function parseEnvelope(
  bytes: string,
  bodyKeys: readonly string[],
  schema: string,
): Envelope {
  if (hasDuplicateJsonKeys(bytes))
    return { ok: false, findings: ['MANIFEST_DUPLICATE_KEY'] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(bytes);
  } catch {
    return { ok: false, findings: ['MANIFEST_UNPARSEABLE'] };
  }
  const shape = closedShapeFindings(parsed, ENVELOPE_KEYS, 'envelope');
  if (shape.length > 0) return { ok: false, findings: shape };
  const env = parsed as { body: unknown; signatures: unknown };
  const body = closedShapeFindings(env.body, bodyKeys, 'body');
  if (body.length > 0) return { ok: false, findings: body };
  const b = env.body as Record<string, unknown>;
  if (b.schema !== schema) return { ok: false, findings: ['SCHEMA_UNKNOWN'] };
  if (!Array.isArray(env.signatures))
    return { ok: false, findings: ['SIGNATURES_INVALID'] };
  return { ok: true, body: b, signatures: env.signatures };
}

function sequenceFindings(
  b: ProfileManifestBody,
  prior: PriorProfile | null,
): string[] {
  if (!Number.isInteger(b.sequence) || b.sequence < 1)
    return ['SEQUENCE_INVALID'];
  if (prior === null)
    return b.predecessor_digest === null ? [] : ['PREDECESSOR_UNKNOWN'];
  const f: string[] = [];
  if (b.predecessor_digest !== prior.manifest_digest)
    f.push('PREDECESSOR_MISMATCH');
  if (b.sequence <= prior.sequence) f.push('SEQUENCE_NOT_MONOTONIC');
  return f;
}

function windowFindings(b: ProfileManifestBody, now: Date): string[] {
  const from = Date.parse(b.effective_from);
  const to = Date.parse(b.effective_to);
  if (
    !Number.isFinite(now.getTime()) ||
    typeof b.effective_from !== 'string' ||
    typeof b.effective_to !== 'string' ||
    Number.isNaN(from) ||
    Number.isNaN(to) ||
    from >= to
  ) {
    return ['EFFECTIVE_WINDOW_INVALID'];
  }
  return to <= now.getTime() ? ['EFFECTIVE_WINDOW_EXPIRED'] : [];
}

function cohortFindings(cohort: unknown): string[] {
  if (cohort === null) return [];
  if (
    closedShapeFindings(cohort, ['cohort_id', 'revision'], 'cohort').length > 0
  )
    return ['COHORT_INVALID'];
  const c = cohort as { cohort_id: unknown; revision: unknown };
  return isIdentifier(c.cohort_id) &&
    Number.isInteger(c.revision) &&
    (c.revision as number) >= 1
    ? []
    : ['COHORT_INVALID'];
}

/**
 * ADR-007 section 6: "admission checks that a cohort manifest's enabled set
 * contains the publication baseline's `PUBLICATION` set" (repeated in T3
 * (ii) for the three `PRE_PRINCIPAL` operations: "a cohort manifest's enabled
 * set contains the baseline's `PUBLICATION` set"). Build-list choice 5: with no admitted baseline for
 * the target (absent, ambiguous, unverifiable, of another target or out of
 * its window) the cohort is refused. The baseline's `PUBLICATION` set is its
 * enabled set when its own verified scope is `PUBLICATION`. A baseline that
 * does not list sign-in, refresh and logout does not resolve either, so with
 * containment T3 (iii) holds: "a cohort manifest whose enabled set lacks any
 * of the three is refused admission".
 */
function cohortBaselineFindings(
  b: ProfileManifestBody,
  baseline: ProfileManifestBody | null,
  now: Date,
): string[] {
  if (b.cohort === null) return [];
  if (
    !baseline ||
    baseline.cohort !== null ||
    !sameTarget(baseline.target, b.target) ||
    !isStringArray(baseline.enabled_operations) ||
    windowFindings(baseline, now).length > 0 ||
    baselinePrePrincipalFindings(baseline).length > 0 ||
    !isTargetPublication(baseline)
  )
    return ['COHORT_BASELINE_UNRESOLVED'];
  const enabled = new Set(
    isStringArray(b.enabled_operations) ? b.enabled_operations : [],
  );
  return baseline.enabled_operations
    .filter((op) => !enabled.has(op))
    .map((op) => `COHORT_BASELINE_NOT_CONTAINED:${op}`);
}

/**
 * ADR-007 section 6 (T1): "the `PUBLICATION` scope value is the
 * deployment-target key of the first bullet", so a baseline is a
 * `PUBLICATION` manifest whose `publication_id` is its own target's key.
 */
function isTargetPublication(b: ProfileManifestBody): boolean {
  return (
    b.scope.kind === 'PUBLICATION' &&
    b.scope.publication_id === deploymentTargetKey(b.target)
  );
}

/**
 * ADR-007 section 6, T3 (ii): "the baseline and every cohort manifest each
 * list all three". A cohort-free `PUBLICATION` manifest (the baseline) that
 * lacks sign-in, refresh or logout is refused. The three are the execution
 * ids of the catalogue vocabulary's closed id list, never a second list.
 */
function baselinePrePrincipalFindings(b: ProfileManifestBody): string[] {
  if (b.cohort !== null || b.scope.kind !== 'PUBLICATION') return [];
  const enabled = new Set(
    isStringArray(b.enabled_operations) ? b.enabled_operations : [],
  );
  return PRE_PRINCIPAL_EXECUTION_IDS.filter((op) => !enabled.has(op)).map(
    (op) => `BASELINE_PRE_PRINCIPAL_MISSING:${op}`,
  );
}

/**
 * The resolved baseline's `PUBLICATION` set for a cohort candidate it
 * contains; empty for a cohort-free candidate, when no baseline resolves, when
 * the baseline is not `PUBLICATION`-scoped or when containment fails.
 */
function baselinePublicationSet(
  b: ProfileManifestBody,
  baseline: ProfileManifestBody | null,
  now: Date,
): ReadonlySet<string> {
  if (
    b.cohort === null ||
    !baseline ||
    baseline.scope.kind !== 'PUBLICATION' ||
    cohortBaselineFindings(b, baseline, now).length > 0
  )
    return new Set();
  return new Set(baseline.enabled_operations);
}

function operationFindings(
  b: ProfileManifestBody,
  catalogue: ReadonlySet<string>,
): string[] {
  if (!isStringArray(b.enabled_operations) || b.enabled_operations.length === 0)
    return ['OPERATIONS_INVALID'];
  const f: string[] = [];
  const enabled = new Set(b.enabled_operations);
  if (enabled.size !== b.enabled_operations.length)
    f.push('OPERATION_DUPLICATE');
  const control: readonly string[] = RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS;
  for (const op of enabled) {
    if (!catalogue.has(op)) f.push(`OPERATION_NOT_CATALOGUED:${op}`);
    if (control.includes(op))
      f.push(`CONTROL_PLANE_OPERATION_IN_PROFILE:${op}`);
  }
  f.push(...withheldOperationFindings(enabled));
  if (!isPlainObject(b.dependencies)) return [...f, 'DEPENDENCIES_INVALID'];
  for (const [op, deps] of Object.entries(b.dependencies)) {
    if (!enabled.has(op)) f.push(`DEPENDENCY_OWNER_NOT_ENABLED:${op}`);
    if (!isStringArray(deps)) f.push(`DEPENDENCIES_INVALID:${op}`);
    else
      for (const d of deps)
        if (!enabled.has(d)) f.push(`DEPENDENCY_NOT_CLOSED:${op}->${d}`);
  }
  return f;
}

export function quorumFindings(
  action: QuorumAction,
  schema: string,
  body: Record<string, unknown>,
  signatures: unknown[],
  policy: BootPolicy,
): { findings: string[]; signers: string[] } {
  const rule = policy.quorum[action];
  if (
    closedShapeFindings(rule, ['role', 'threshold'], 'quorum').length > 0 ||
    rule.role !== RELEASE_AUTHORITY_ACTION_ROLES[action] ||
    rule.threshold !== 1
  ) {
    return { findings: ['QUORUM_POLICY_INVALID'], signers: [] };
  }
  const payload = signingPayload(schema, body);
  const signers = new Set<string>();
  // Review F6: the threshold counts distinct signer identities (public key
  // material), so one key listed under two ids can never count twice.
  const identities = new Set<string>();
  const findings: string[] = [];
  for (const [i, sig] of signatures.entries()) {
    if (closedShapeFindings(sig, SIGNATURE_KEYS, `sig${i}`).length > 0) {
      findings.push(`SIGNATURE_MALFORMED:${i}`);
      continue;
    }
    const s = sig as { key_id: string; algorithm: string; signature: string };
    const key = policy.keys.find((k) => k.key_id === s.key_id);
    if (!key) findings.push(`SIGNER_UNKNOWN:${s.key_id}`);
    else if (key.revoked) findings.push(`SIGNER_REVOKED:${s.key_id}`);
    else if (!key.roles.includes(rule.role))
      findings.push(`SIGNER_UNAUTHORIZED:${s.key_id}`);
    else if (s.algorithm !== key.algorithm)
      findings.push(`SIGNATURE_ALGORITHM_MISMATCH:${s.key_id}`);
    else if (signers.has(s.key_id) || identities.has(key.public_key))
      findings.push(`SIGNER_DUPLICATE:${s.key_id}`);
    else {
      const pub = ed25519PublicKey(key.public_key);
      if (!pub || !verifyEd25519(pub, payload, s.signature))
        findings.push(`SIGNATURE_INVALID:${s.key_id}`);
      else {
        signers.add(s.key_id);
        identities.add(key.public_key);
      }
    }
  }
  if (signers.size < rule.threshold) findings.push('QUORUM_INSUFFICIENT');
  return { findings, signers: [...signers].sort() };
}

function finish<B>(
  kind: AdmissionReceipt['kind'],
  action: QuorumAction,
  env: Extract<Envelope, { ok: true }>,
  body: B,
  findings: string[],
  ctx: AdmissionContext,
  artifactDigest: string | null,
  sequence: number | null,
  checks: readonly string[],
): AdmissionVerdict<B> {
  const schema = env.body.schema as string;
  const quorum = quorumFindings(
    action,
    schema,
    env.body,
    env.signatures,
    ctx.policy,
  );
  const all = [...findings, ...quorum.findings];
  if (all.length > 0) return { ok: false, findings: all };
  const unsigned = {
    kind,
    manifest_digest: manifestDigest(env.body),
    policy_digest: ctx.policy_digest,
    artifact_manifest_digest: artifactDigest,
    sequence,
    signer_key_ids: Object.freeze(quorum.signers),
    checks: Object.freeze([...checks]),
    admitted_at: ctx.now.toISOString(),
  };
  const receipt: AdmissionReceipt = Object.freeze({
    ...unsigned,
    receipt_digest: sha256Digest(canonicalJson(unsigned)),
  });
  return { ok: true, body, receipt };
}

function streamBoundFindings(b: ProfileManifestBody): string[] {
  if (!isPlainObject(b.stream_bounds)) return ['STREAM_BOUNDS_INVALID'];
  const f: string[] = [];
  const enabled = new Set(
    isStringArray(b.enabled_operations) ? b.enabled_operations : [],
  );
  for (const [op, bound] of Object.entries(b.stream_bounds)) {
    if (!enabled.has(op)) f.push(`STREAM_BOUND_OPERATION_NOT_ENABLED:${op}`);
    const ok =
      closedShapeFindings(bound, ['max_bytes', 'chunk_bytes'], 'bound')
        .length === 0 &&
      Number.isInteger(bound.max_bytes) &&
      Number.isInteger(bound.chunk_bytes) &&
      bound.chunk_bytes >= 1 &&
      bound.chunk_bytes <= bound.max_bytes;
    if (!ok) f.push(`STREAM_BOUND_INVALID:${op}`);
  }
  return f;
}

/**
 * ADR-007 section 7 / review F3: a stored profile manifest is re-verified at
 * selection against the CURRENT boot policy: its bytes must still parse, hash
 * to the stored digest and carry a quorum of currently trusted keys. A rotated
 * or revoked key, or a database row whose bytes were altered, stops serving.
 */
export function storedProfileStillTrusted(
  bytes: string,
  expectedDigest: string,
  policy: BootPolicy,
): ProfileManifestBody | null {
  const env = parseEnvelope(bytes, PROFILE_KEYS, PROFILE_MANIFEST_SCHEMA);
  if (
    !env.ok ||
    !isProfileManifestBody(env.body) ||
    manifestDigest(env.body) !== expectedDigest
  )
    return null;
  const quorum = quorumFindings(
    'ADMIT_PROFILE',
    PROFILE_MANIFEST_SCHEMA,
    env.body,
    env.signatures,
    policy,
  );
  return quorum.findings.length === 0 ? env.body : null;
}
