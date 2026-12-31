/**
 * Feature 80 US-80.3 / US-80.4 (API row: GET /security/settings gains
 * truthful supply-chain and key-version posture fields).
 *
 * A control is reported true ONLY when the newest release_evidence row of its
 * kind for the RUNNING artifact (surface 'backend', artifact digest and
 * catalogue digest, both server-derived from currentArtifactIdentity) has
 * result PASS and population_count > 0. Missing, failing, zero-population,
 * wrong-artifact, future-dated or unreadable evidence yields false. A later
 * FAIL supersedes an earlier PASS. Only records in force count (FR-025), and
 * each control's state says PASS, FAIL or NOT_AVAILABLE. key_versioning is true only when every
 * KEY_PURPOSES entry has exactly one ACTIVE encryption_key_versions row and no
 * ACTIVE row names an unknown purpose.
 *
 * Freshness: neither the feature spec (NFR, Observability, Failure Modes) nor
 * BLUEPRINT.md states a numeric freshness window for release evidence, so
 * "current" is bound to the running artifact digest only (evidence for an
 * earlier build never counts). OPEN QUESTION US-80.3-FRESHNESS: should
 * evidence also expire after a time window?
 *
 * Both tables are PLATFORM_CONTROL_PLANE (no tenant column). The scope is
 * fixed here; no caller-selected value reaches either query. Only booleans
 * and static notes leave this file: no digest, key id, fingerprint or count.
 */
import type { PrismaService } from '../prisma/prisma.service';
import { KEY_PURPOSES } from '../common/graph-security-keys-supply-chain-policy-helper';
import { currentArtifactIdentity } from '../release-control/release-control-runtime.helper';
import {
  buildEnforcement,
  SUPPLY_CHAIN_CONTROLS,
  supplyChainPostureView,
  type SecurityEnforcementView,
  type SupplyChainControl,
  type SupplyChainPostureFlags,
} from './security-enforcement';
import { evidenceInForce } from './release-evidence/release-evidence-in-force.helper';

const SHA256_HEX = /^[0-9a-f]{64}$/;
const RUNNING_SURFACE = 'backend';
/** Bounded reads: four kinds per artifact; at most ten versions per purpose. */
const EVIDENCE_READ_LIMIT = 100;
const ACTIVE_KEY_READ_LIMIT = 100;

/** Evidence kind that proves each artifact-bound control. */
export const EVIDENCE_KIND_FOR: Readonly<
  Record<Exclude<SupplyChainControl, 'key_versioning'>, string>
> = Object.freeze({
  supply_chain_scans: 'SCAN',
  build_provenance: 'PROVENANCE',
  sbom: 'SBOM',
  security_headers: 'HEADERS',
});

export interface RunningArtifact {
  artifact_digest: string;
  catalogue_digest: string;
}

export interface PostureEvidenceRow {
  id?: string;
  supersedes_id?: string | null;
  artifact_digest: string;
  catalogue_digest: string;
  surface: string;
  kind: string;
  result: string;
  population_count: number;
  captured_at: Date;
}

export interface PostureKeyRow {
  purpose: string;
  state: string;
}

export function isKnownArtifact(
  a: RunningArtifact | null | undefined,
): a is RunningArtifact {
  return (
    !!a &&
    SHA256_HEX.test(a.artifact_digest) &&
    SHA256_HEX.test(a.catalogue_digest)
  );
}

type ArtifactControl = keyof typeof EVIDENCE_KIND_FOR;

/** NOT_AVAILABLE: no record in force speaks for this control. */
export type EvidenceState = 'PASS' | 'FAIL' | 'NOT_AVAILABLE';

const FAILED_NOTES: Record<ArtifactControl, string> = {
  supply_chain_scans:
    'Release evidence in force for the running artifact records a failed or empty security scan.',
  build_provenance:
    'Release evidence in force for the running artifact records failed build provenance.',
  sbom: 'Release evidence in force for the running artifact records a failed or empty SBOM.',
  security_headers:
    'Release evidence in force for the running artifact records failed security-header checks.',
};

/**
 * Pure: the newest record in force per kind for the running artifact decides.
 * Rows are re-checked against the artifact even though the query filters by it.
 */
export function supplyChainEvidenceStates(
  artifact: RunningArtifact | null | undefined,
  rows: readonly PostureEvidenceRow[],
  now: Date,
): Record<ArtifactControl, EvidenceState> {
  const out: Record<ArtifactControl, EvidenceState> = {
    supply_chain_scans: 'NOT_AVAILABLE',
    build_provenance: 'NOT_AVAILABLE',
    sbom: 'NOT_AVAILABLE',
    security_headers: 'NOT_AVAILABLE',
  };
  if (!isKnownArtifact(artifact)) return out;
  const mine = evidenceInForce(rows)
    .filter(
      (r) =>
        r.surface === RUNNING_SURFACE &&
        r.artifact_digest === artifact.artifact_digest &&
        r.catalogue_digest === artifact.catalogue_digest &&
        r.captured_at instanceof Date &&
        !Number.isNaN(r.captured_at.getTime()) &&
        r.captured_at.getTime() <= now.getTime(),
    )
    .sort((a, b) => b.captured_at.getTime() - a.captured_at.getTime());
  for (const [control, kind] of Object.entries(EVIDENCE_KIND_FOR) as Array<
    [ArtifactControl, string]
  >) {
    const newest = mine.find((r) => r.kind === kind);
    if (!newest) continue;
    out[control] =
      newest.result === 'PASS' && Number(newest.population_count) > 0
        ? 'PASS'
        : 'FAIL';
  }
  return out;
}

/** True only for a PASS; NOT_AVAILABLE and FAIL are both false. */
export function evidenceFlags(
  artifact: RunningArtifact | null | undefined,
  rows: readonly PostureEvidenceRow[],
  now: Date,
): Omit<SupplyChainPostureFlags, 'key_versioning'> {
  const states = supplyChainEvidenceStates(artifact, rows, now);
  return {
    supply_chain_scans: states.supply_chain_scans === 'PASS',
    build_provenance: states.build_provenance === 'PASS',
    sbom: states.sbom === 'PASS',
    security_headers: states.security_headers === 'PASS',
  };
}

/** Pure: exactly one ACTIVE version for every catalogue purpose, nothing else. */
export function keyVersioningFlag(
  activeRows: readonly PostureKeyRow[] | null,
): boolean {
  if (!activeRows || activeRows.length >= ACTIVE_KEY_READ_LIMIT) return false;
  const known = new Set<string>(KEY_PURPOSES);
  const counts = new Map<string, number>();
  for (const r of activeRows) {
    if (r.state !== 'ACTIVE') continue;
    if (!known.has(r.purpose)) return false;
    counts.set(r.purpose, (counts.get(r.purpose) ?? 0) + 1);
  }
  return KEY_PURPOSES.every((p) => counts.get(p) === 1);
}

type PosturePrisma = Pick<
  PrismaService,
  'release_evidence' | 'encryption_key_versions'
>;

async function readEvidence(
  prisma: PosturePrisma,
  artifact: RunningArtifact,
): Promise<PostureEvidenceRow[]> {
  try {
    return await prisma.release_evidence.findMany({
      where: {
        surface: RUNNING_SURFACE,
        artifact_digest: artifact.artifact_digest,
        catalogue_digest: artifact.catalogue_digest,
        kind: { in: Object.values(EVIDENCE_KIND_FOR) },
      },
      orderBy: [{ captured_at: 'desc' }, { id: 'desc' }],
      take: EVIDENCE_READ_LIMIT,
      select: {
        id: true,
        supersedes_id: true,
        artifact_digest: true,
        catalogue_digest: true,
        surface: true,
        kind: true,
        result: true,
        population_count: true,
        captured_at: true,
      },
    });
  } catch {
    return []; // unreadable evidence is missing evidence
  }
}

async function readActiveKeys(
  prisma: PosturePrisma,
): Promise<PostureKeyRow[] | null> {
  try {
    return await prisma.encryption_key_versions.findMany({
      where: { state: 'ACTIVE' },
      orderBy: { id: 'asc' },
      take: ACTIVE_KEY_READ_LIMIT,
      select: { purpose: true, state: true },
    });
  } catch {
    return null;
  }
}

async function readPosture(
  prisma: PosturePrisma,
  artifact: RunningArtifact | null,
  now: Date,
) {
  const [rows, keys] = await Promise.all([
    isKnownArtifact(artifact)
      ? readEvidence(prisma, artifact)
      : Promise.resolve([]),
    readActiveKeys(prisma),
  ]);
  const flags: SupplyChainPostureFlags = {
    ...evidenceFlags(artifact, rows, now),
    key_versioning: keyVersioningFlag(keys),
  };
  return { flags, states: supplyChainEvidenceStates(artifact, rows, now) };
}

/** Posture flags for the running artifact; every failure path is false. */
export async function supplyChainPostureFlags(
  prisma: PosturePrisma,
  artifact: RunningArtifact | null = currentArtifactIdentity(),
  now: Date = new Date(),
): Promise<SupplyChainPostureFlags> {
  return (await readPosture(prisma, artifact, now)).flags;
}

/** The enforcement block of GET /security/settings with its posture filled in. */
export async function enforcementWithSupplyChain(
  prisma: PosturePrisma,
  artifact: RunningArtifact | null = currentArtifactIdentity(),
  now: Date = new Date(),
): Promise<SecurityEnforcementView> {
  const { flags, states } = await readPosture(prisma, artifact, now);
  const view = supplyChainPostureView(flags);
  const notes = SUPPLY_CHAIN_CONTROLS.map((control, i) =>
    control !== 'key_versioning' && states[control] === 'FAIL'
      ? FAILED_NOTES[control]
      : view.notes[i],
  );
  return { ...buildEnforcement(), supply_chain: { ...view, notes } };
}
