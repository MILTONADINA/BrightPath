/**
 * Feature 80 exact-artifact provenance (FR-013, FR-014, FR-022, US-80.4).
 *
 * Evidence identity is the git tree hash plus the operation-catalogue digest
 * (J-C18). A candidate artifact is accepted only when its per-surface digest
 * equals the tested artifact's digest recorded in the BuildProvenanceRecord
 * AND the record carries a protected-branch ancestry receipt (ADR-004). A
 * rebuilt artifact with the same source file names has a different digest and
 * is rejected; so is an artifact built from the wrong branch.
 *
 * Pure: no I/O, no clock.
 */

const SHA256_HEX = /^[0-9a-f]{64}$/;
const GIT_OBJECT = /^[0-9a-f]{40}$/;

export const SURFACES = [
  'backend',
  'portal',
  'marketing',
  'android',
  'ios',
] as const;
export type Surface = (typeof SURFACES)[number];

/** Protected branches whose ancestry receipts admit an artifact (ADR-004). */
export const PROTECTED_BRANCHES = Object.freeze(['main', 'dev']);

export interface AncestryReceipt {
  branch: string;
  /** The commit is an ancestor of (or equal to) the protected branch head. */
  is_ancestor: boolean;
}

/** BuildProvenanceRecord (Key Entities). Digests are lowercase sha256 hex. */
export interface BuildProvenanceRecord {
  source_commit: string;
  tree_hash: string;
  catalogue_digest: string;
  ancestry: AncestryReceipt;
  lockfile_digests: Record<string, string>;
  toolchain: Record<string, string>;
  generated_client_digests: Record<string, string>;
  configuration_digest: string;
  artifact_digests: Partial<Record<Surface, string>>;
  sbom_digests: Partial<Record<Surface, string>>;
}

export interface CandidateArtifact {
  surface: Surface;
  artifact_digest: string;
  tree_hash: string;
  catalogue_digest: string;
}

export type ProvenanceVerdict =
  { accepted: true } | { accepted: false; reason: ProvenanceRejection };

export type ProvenanceRejection =
  | 'RECORD_INCOMPLETE'
  | 'BRANCH_NOT_PROTECTED'
  | 'ANCESTRY_UNPROVEN'
  | 'TREE_HASH_MISMATCH'
  | 'CATALOGUE_DIGEST_MISMATCH'
  | 'SURFACE_NOT_RECORDED'
  | 'ARTIFACT_DIGEST_MISMATCH';

const digestMapOk = (m: Record<string, string>) =>
  Object.keys(m).length > 0 &&
  Object.values(m).every((d) => SHA256_HEX.test(d));

/**
 * FR-022: every surface with a recorded artifact digest must also record the
 * digest of its SBOM; an artifact with no SBOM identity is not provenance.
 */
const sbomRecordedForEveryArtifact = (r: BuildProvenanceRecord): boolean =>
  (Object.keys(r.artifact_digests) as Surface[]).every((surface) =>
    SHA256_HEX.test(r.sbom_digests[surface] ?? ''),
  );

/** A record with a missing or malformed identity field proves nothing. */
export function provenanceRecordComplete(r: BuildProvenanceRecord): boolean {
  return (
    sbomRecordedForEveryArtifact(r) &&
    GIT_OBJECT.test(r.source_commit) &&
    GIT_OBJECT.test(r.tree_hash) &&
    SHA256_HEX.test(r.catalogue_digest) &&
    SHA256_HEX.test(r.configuration_digest) &&
    digestMapOk(r.lockfile_digests) &&
    digestMapOk(r.generated_client_digests) &&
    Object.keys(r.toolchain).length > 0 &&
    digestMapOk(r.artifact_digests)
  );
}

export function verifyArtifactProvenance(
  record: BuildProvenanceRecord,
  candidate: CandidateArtifact,
): ProvenanceVerdict {
  if (!provenanceRecordComplete(record))
    return { accepted: false, reason: 'RECORD_INCOMPLETE' };
  if (!PROTECTED_BRANCHES.includes(record.ancestry.branch))
    return { accepted: false, reason: 'BRANCH_NOT_PROTECTED' };
  if (!record.ancestry.is_ancestor)
    return { accepted: false, reason: 'ANCESTRY_UNPROVEN' };
  if (candidate.tree_hash !== record.tree_hash)
    return { accepted: false, reason: 'TREE_HASH_MISMATCH' };
  if (candidate.catalogue_digest !== record.catalogue_digest)
    return { accepted: false, reason: 'CATALOGUE_DIGEST_MISMATCH' };
  const tested = record.artifact_digests[candidate.surface];
  if (!tested) return { accepted: false, reason: 'SURFACE_NOT_RECORDED' };
  if (tested !== candidate.artifact_digest)
    return { accepted: false, reason: 'ARTIFACT_DIGEST_MISMATCH' };
  return { accepted: true };
}

/**
 * DeploymentVerification (FR-014): after activation, the deployed artifact's
 * reported identity must equal the provenance record. A healthy response from
 * the wrong artifact is a rejection, not a pass.
 */
export interface DeployedIdentity {
  surface: Surface;
  healthy: boolean;
  artifact_digest: string | null;
  tree_hash: string | null;
  catalogue_digest: string | null;
}

export function verifyDeployment(
  record: BuildProvenanceRecord,
  deployed: DeployedIdentity,
): ProvenanceVerdict {
  if (
    !deployed.healthy ||
    !deployed.artifact_digest ||
    !deployed.tree_hash ||
    !deployed.catalogue_digest
  )
    return { accepted: false, reason: 'RECORD_INCOMPLETE' };
  return verifyArtifactProvenance(record, {
    surface: deployed.surface,
    artifact_digest: deployed.artifact_digest,
    tree_hash: deployed.tree_hash,
    catalogue_digest: deployed.catalogue_digest,
  });
}

// ------------------------------------------------------------- SBOM (FR-022)

export interface SbomSummary {
  bom_format: unknown;
  spec_version: unknown;
  component_count: number;
  /** Lockfile digest the SBOM claims it was generated from. */
  claimed_lockfile_digest: string | null;
}

export type SbomVerdict =
  | { pass: true }
  | {
      pass: false;
      rule:
        | 'SBOM_MISSING'
        | 'SBOM_FORMAT'
        | 'SBOM_EMPTY'
        | 'SBOM_LOCKFILE_MISMATCH';
    };

/** CycloneDX 1.5 JSON, non-empty, generated from the committed lockfile (O-80-6). */
export function evaluateSbom(
  sbom: SbomSummary | null,
  lockfileDigest: string,
): SbomVerdict {
  if (!sbom) return { pass: false, rule: 'SBOM_MISSING' };
  if (sbom.bom_format !== 'CycloneDX' || sbom.spec_version !== '1.5')
    return { pass: false, rule: 'SBOM_FORMAT' };
  if (sbom.component_count <= 0) return { pass: false, rule: 'SBOM_EMPTY' };
  if (sbom.claimed_lockfile_digest !== lockfileDigest)
    return { pass: false, rule: 'SBOM_LOCKFILE_MISMATCH' };
  return { pass: true };
}

/** Read the summary fields from a parsed CycloneDX document. */
export function summariseCycloneDx(
  doc: unknown,
  lockfilePropertyName = 'brightpath:lockfile_sha256',
): SbomSummary {
  const d = (doc ?? {}) as Record<string, unknown>;
  const components = Array.isArray(d.components) ? d.components : [];
  const meta = (d.metadata ?? {}) as Record<string, unknown>;
  const props = Array.isArray(meta.properties)
    ? (meta.properties as Array<{ name?: unknown; value?: unknown }>)
    : [];
  const claimed = props.find((p) => p.name === lockfilePropertyName);
  return {
    bom_format: d.bomFormat,
    spec_version: d.specVersion,
    component_count: components.length,
    claimed_lockfile_digest:
      typeof claimed?.value === 'string' ? claimed.value : null,
  };
}
