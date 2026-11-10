/**
 * BPA-SURFACE-CONTRACTS D3 - release artifact set (US-35.5).
 *
 * FR-013 one manifest binds the complete artifact set (backend build and
 *        runtime config, portal/PWA and marketing assets with routing and
 *        headers, Android/iOS binaries and channels, OpenAPI and TS/Dart
 *        projections, ordered migrations, Edge/cron/queue/storage-policy
 *        artifacts, lockfiles/SBOM, provenance receipts, versioned
 *        subprofiles); an absent surface is explicit `N/A:<receipt-ref>`.
 * FR-014 each member carries media type, digest, provenance, compatibility
 *        bounds and target environment; a mutable tag, branch, deployment URL
 *        or repository hash alone never suffices; evidence identity is the
 *        git tree hash plus the catalogue digest (J-C18).
 * FR-015 substituting, omitting or adding a member, or serving a mutable tag
 *        under the same name, fails admission before exposure and leaves the
 *        previous admitted set and its recovery evidence intact.
 * Also BP-BLUEPRINT-0005/0007/0013/0026-R01: substituted backend identity,
 * changed lock/toolchain, missing hosting evidence, and skipped/empty/masked
 * checks each invalidate the release evidence.
 *
 * Pure. Decision STRUCT-CLOSED-CLASS: the manifest is a signed,
 * content-addressed FILE for the first profile (no table). ADR-007 is
 * Proposed, so admission is proved in test identities only; nothing here
 * activates a release or relaxes ReleaseAdmissionGuard.
 */
import {
  type SurfaceContractFinding,
  canonicalJsonDigest,
  finding,
  isContentDigest,
  isGitObjectId,
} from './graph-surface-contracts-policy-helper';

export const REQUIRED_MEMBER_KINDS = [
  'backend_build',
  'backend_runtime_config',
  'portal_assets',
  'portal_routing_headers',
  'marketing_assets',
  'marketing_routing_headers',
  'android_binary',
  'ios_binary',
  'openapi',
  'typescript_projection',
  'dart_projection',
  'migrations',
  'edge_functions',
  'cron',
  'queue',
  'storage_policy',
  'lockfiles',
  'sbom',
  'provenance',
  'subprofiles',
] as const;
export type ArtifactMemberKind = (typeof REQUIRED_MEMBER_KINDS)[number];

export interface CompatibilityBounds {
  readonly min: string;
  readonly max: string;
}

export interface PresentMember {
  readonly kind: ArtifactMemberKind;
  readonly name: string;
  readonly mediaType: string;
  readonly digest: string; // sha256:<hex>
  readonly provenance: {
    readonly sourceTreeHash: string;
    readonly builder: string;
    readonly receiptRef: string;
  };
  readonly compatibility: CompatibilityBounds;
  readonly environment: string;
}

export interface AbsentMember {
  readonly kind: ArtifactMemberKind;
  readonly naReceipt: string; // N/A:<decision-receipt-ref>
}

export type ManifestMember = PresentMember | AbsentMember;

export interface ReleaseArtifactManifest {
  readonly environment: string;
  readonly treeHash: string;
  readonly catalogueDigest: string;
  readonly members: readonly ManifestMember[];
}

const NA_RECEIPT = /^N\/A:\S+$/;

export const isAbsentMember = (m: ManifestMember): m is AbsentMember =>
  'naReceipt' in m;

/** Content identity of a manifest (what recovery selects by). */
export function manifestDigest(m: ReleaseArtifactManifest): string {
  return canonicalJsonDigest(m);
}

/** FR-013 / FR-014 structural validation of the manifest itself. */
export function validateManifest(
  m: ReleaseArtifactManifest,
): SurfaceContractFinding[] {
  const out: SurfaceContractFinding[] = [];
  if (!isGitObjectId(m.treeHash) || !isContentDigest(m.catalogueDigest)) {
    out.push(
      finding('artifact_identity_missing', 'tree_hash+catalogue_digest'),
    );
  }
  for (const kind of REQUIRED_MEMBER_KINDS) {
    if (!m.members.some((x) => x.kind === kind))
      out.push(finding('artifact_member_missing', kind));
  }
  const seen = new Map<string, string>();
  for (const x of m.members) {
    if (isAbsentMember(x)) {
      if (!NA_RECEIPT.test(x.naReceipt))
        out.push(finding('artifact_member_invalid', `${x.kind}:na`));
      if (m.members.some((y) => y !== x && y.kind === x.kind)) {
        out.push(finding('artifact_member_duplicate', `${x.kind}:na+present`));
      }
      continue;
    }
    const key = `${x.kind}/${x.name}`;
    const prior = seen.get(key);
    if (prior !== undefined) {
      out.push(finding('artifact_member_duplicate', key));
      continue;
    }
    seen.set(key, x.digest);
    if (!isContentDigest(x.digest))
      out.push(finding('artifact_mutable_reference', key));
    if (
      !x.mediaType ||
      !x.provenance?.builder ||
      !x.provenance.receiptRef ||
      !isGitObjectId(x.provenance.sourceTreeHash)
    ) {
      out.push(finding('artifact_member_invalid', `${key}:provenance`));
    }
    if (!x.compatibility?.min || !x.compatibility.max)
      out.push(finding('artifact_member_invalid', `${key}:compat`));
    if (x.environment !== m.environment)
      out.push(finding('artifact_environment_mismatch', key));
  }
  return out;
}

/** What the target environment would actually serve, as observed. */
export interface ObservedMember {
  readonly kind: ArtifactMemberKind;
  readonly name: string;
  /** Resolved digest of the bytes served; undefined when only a tag resolved. */
  readonly digest?: string;
  /** A tag, branch, URL or version the member was referenced by, if any. */
  readonly reference?: string;
}

export interface VersionAlignment {
  readonly openapiVersion: string;
  readonly sdkVersion: string;
  readonly schemaVersion: string;
  readonly nativeVersion?: string;
}

export interface AdmissionInput {
  readonly candidate: ReleaseArtifactManifest;
  readonly observed: readonly ObservedMember[];
  readonly previousAdmitted: ReleaseArtifactManifest | null;
  readonly targetEnvironment: string;
  readonly versions?: VersionAlignment;
  /** Accepted version per member kind, compared against declared bounds. */
  readonly declaredVersions?: Partial<Record<ArtifactMemberKind, string>>;
}

export interface AdmissionVerdict {
  readonly admitted: boolean;
  readonly findings: readonly SurfaceContractFinding[];
  /** The set that serves after the decision; previous on any refusal. */
  readonly serving: ReleaseArtifactManifest | null;
  readonly servingDigest: string | null;
}

function cmpVersion(a: string, b: string): number {
  const pa = a.split(/[.+-]/).map((x) => Number(x) || 0);
  const pb = b.split(/[.+-]/).map((x) => Number(x) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return Math.sign(d);
  }
  return 0;
}

export function withinBounds(version: string, b: CompatibilityBounds): boolean {
  return cmpVersion(version, b.min) >= 0 && cmpVersion(version, b.max) <= 0;
}

/** FR-015: one decision before exposure; the previous set is never mutated. */
export function evaluateArtifactAdmission(
  input: AdmissionInput,
): AdmissionVerdict {
  const { candidate } = input;
  const out = validateManifest(candidate);
  if (candidate.environment !== input.targetEnvironment) {
    out.push(finding('artifact_environment_mismatch', input.targetEnvironment));
  }
  const present = candidate.members.filter(
    (m): m is PresentMember => !isAbsentMember(m),
  );
  const observedKeys = new Map<string, ObservedMember[]>();
  for (const o of input.observed) {
    const key = `${o.kind}/${o.name}`;
    observedKeys.set(key, [...(observedKeys.get(key) ?? []), o]);
  }
  for (const m of present) {
    const key = `${m.kind}/${m.name}`;
    const obs = observedKeys.get(key) ?? [];
    if (obs.length === 0)
      out.push(finding('artifact_member_missing', `observed:${key}`));
    if (obs.length > 1)
      out.push(finding('artifact_member_duplicate', `observed:${key}`));
    for (const o of obs) {
      if (
        o.digest === undefined ||
        (o.reference !== undefined && !isContentDigest(o.reference))
      ) {
        out.push(finding('artifact_mutable_reference', `observed:${key}`));
      }
      if (o.digest !== undefined && o.digest !== m.digest) {
        out.push(finding('artifact_member_substituted', key));
      }
    }
    const declared = input.declaredVersions?.[m.kind];
    if (declared !== undefined && !withinBounds(declared, m.compatibility)) {
      out.push(finding('artifact_version_mismatch', `${key}@${declared}`));
    }
  }
  for (const [key, obs] of observedKeys) {
    if (!present.some((m) => `${m.kind}/${m.name}` === key)) {
      out.push(finding('artifact_member_unlisted', `${key}:${obs.length}`));
    }
  }
  if (input.versions) {
    const v = input.versions;
    if (v.openapiVersion !== v.sdkVersion)
      out.push(finding('artifact_version_mismatch', 'openapi!=sdk'));
    if (v.nativeVersion !== undefined && v.nativeVersion !== v.openapiVersion) {
      out.push(finding('artifact_version_mismatch', 'native!=openapi'));
    }
    if (!v.schemaVersion)
      out.push(finding('artifact_version_mismatch', 'schema:absent'));
  }
  const admitted = out.length === 0;
  const serving = admitted ? candidate : input.previousAdmitted;
  return {
    admitted,
    findings: out,
    serving,
    servingDigest: serving ? manifestDigest(serving) : null,
  };
}

// ------------------------------------------------- BP-BLUEPRINT-0007-R01

export interface BuildEnvironmentEvidence {
  readonly lockDigests: Readonly<Record<string, string>>;
  readonly toolchainVersions: Readonly<Record<string, string>>;
}

/** A changed lock or toolchain version invalidates prior artifact evidence. */
export function evaluateBuildEvidence(
  recorded: BuildEnvironmentEvidence,
  current: BuildEnvironmentEvidence,
): { valid: boolean; findings: SurfaceContractFinding[] } {
  const out: SurfaceContractFinding[] = [];
  const diff = (
    label: string,
    a: Readonly<Record<string, string>>,
    b: Readonly<Record<string, string>>,
  ) => {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (a[k] !== b[k])
        out.push(finding('artifact_evidence_invalidated', `${label}:${k}`));
    }
  };
  diff('lock', recorded.lockDigests, current.lockDigests);
  diff('toolchain', recorded.toolchainVersions, current.toolchainVersions);
  return { valid: out.length === 0, findings: out };
}

// ------------------------------------------------- BP-BLUEPRINT-0013-R01

export interface HostingReadinessEvidence {
  readonly project?: string;
  readonly team?: string;
  readonly plan?: string;
  readonly region?: string;
  readonly cronLimit?: number;
  readonly declaredOrigins: readonly string[];
  readonly hostname?: string;
  /** Receipt refs proving TLS and ownership of each declared origin. */
  readonly originReceipts: Readonly<Record<string, string>>;
}

/** Missing project/team/plan, origin, region or cron-limit rejects readiness. */
export function evaluateHostingReadiness(e: HostingReadinessEvidence): {
  ready: boolean;
  findings: SurfaceContractFinding[];
} {
  const out: SurfaceContractFinding[] = [];
  for (const [k, v] of [
    ['project', e.project],
    ['team', e.team],
    ['plan', e.plan],
    ['region', e.region],
  ] as const) {
    if (!v) out.push(finding('readiness_evidence_missing', k));
  }
  if (
    e.cronLimit === undefined ||
    !Number.isInteger(e.cronLimit) ||
    e.cronLimit < 0
  ) {
    out.push(finding('readiness_evidence_missing', 'cron_limit'));
  }
  if (e.declaredOrigins.length === 0)
    out.push(finding('readiness_evidence_missing', 'origin'));
  for (const origin of e.declaredOrigins) {
    if (!e.originReceipts[origin])
      out.push(
        finding('readiness_evidence_missing', `origin_receipt:${origin}`),
      );
  }
  if (
    e.hostname &&
    !e.declaredOrigins.some((o) => safeHost(o) === e.hostname)
  ) {
    // A configured hostname alone never passes TLS/ownership (or a preview URL).
    out.push(
      finding(
        'readiness_evidence_missing',
        `hostname_undeclared:${e.hostname}`,
      ),
    );
  }
  return { ready: out.length === 0, findings: out };
}

function safeHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

// ------------------------------------------------- BP-BLUEPRINT-0026-R01

export interface VerificationCheck {
  readonly id: string;
  readonly status: 'pass' | 'fail' | 'skipped';
  readonly casesRun: number;
  readonly logDigest?: string;
  readonly masked: boolean; // e.g. `|| true`, continue-on-error, swallowed exit
}

export interface VerificationRunInput {
  readonly requiredChecks: readonly string[];
  readonly checks: readonly VerificationCheck[];
  readonly testedArtifactDigest: string;
  readonly deployedArtifactDigest: string;
}

/** Skipped, empty, masked or missing checks, or a substituted build, invalidate. */
export function evaluateVerificationRun(input: VerificationRunInput): {
  valid: boolean;
  findings: SurfaceContractFinding[];
} {
  const out: SurfaceContractFinding[] = [];
  for (const id of input.requiredChecks) {
    const c = input.checks.find((x) => x.id === id);
    if (!c) out.push(finding('verification_invalid', `${id}:missing`));
    else if (c.status === 'skipped')
      out.push(finding('verification_invalid', `${id}:skipped`));
    else if (c.casesRun <= 0 || !c.logDigest)
      out.push(finding('verification_invalid', `${id}:empty`));
    else if (c.masked)
      out.push(finding('verification_invalid', `${id}:masked`));
    else if (c.status !== 'pass')
      out.push(finding('verification_invalid', `${id}:failed`));
  }
  if (
    !isContentDigest(input.testedArtifactDigest) ||
    input.testedArtifactDigest !== input.deployedArtifactDigest
  ) {
    out.push(finding('artifact_member_substituted', 'tested!=deployed'));
  }
  return { valid: out.length === 0, findings: out };
}

/** Abort/rollback rehearsal target: only the tested, admitted identity. */
export function planAbortRollback(
  testedArtifactDigest: string,
  previousAdmitted: ReleaseArtifactManifest | null,
): {
  action: 'rollback' | 'halt';
  targetDigest: string | null;
  testedArtifactDigest: string;
} {
  return previousAdmitted
    ? {
        action: 'rollback',
        targetDigest: manifestDigest(previousAdmitted),
        testedArtifactDigest,
      }
    : { action: 'halt', targetDigest: null, testedArtifactDigest };
}
