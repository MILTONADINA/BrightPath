/**
 * Feature 55 FR-009 / FR-010 / FR-012 / FR-013 - deterministic, nonactivating
 * operation-evidence and completion-chain evaluators.
 *
 * Pure: no I/O, no clock, no randomness. Same retained links in, same verdict
 * out (inputs are sorted before evaluation). The evaluator grants no approval
 * and cannot enable a profile (R-4); it only says "complete" or "incomplete"
 * with reasons. A controller returning 200, a green CI run alone or a task
 * marked done are NOT inputs and can never declare completion.
 */
import { createHash } from 'crypto';

/** J-C18: tree hash + catalogue digest + environment identify one build. */
export interface ArtifactBinding {
  treeHash: string;
  catalogueDigest: string;
  environment: string;
}

export const CHAIN_LINK_KINDS = [
  'requirement',
  'acceptance',
  'decision',
  'implementation',
  'evidence',
  'signal',
  'recovery',
] as const;
export type ChainLinkKind = (typeof CHAIN_LINK_KINDS)[number];

export const EVIDENCE_KINDS = [
  'contract_test',
  'dto_test',
  'authorization_mutation',
  'tenant_mutation',
  'idempotency',
  'concurrency',
  'client_generation',
  'production_build',
  'smoke',
] as const;
export type EvidenceKind = (typeof EVIDENCE_KINDS)[number];

/** Always required, whatever the operation's proportion (FR-009/FR-010). */
export const MANDATORY_EVIDENCE_KINDS: readonly EvidenceKind[] = [
  'authorization_mutation',
  'contract_test',
  'dto_test',
  'production_build',
];

export interface EvidenceLink {
  operationId: string;
  linkKind: ChainLinkKind;
  evidenceKind?: EvidenceKind | null;
  /** Evidence kinds the operation's requirement link declares (proportion). */
  declaredEvidenceKinds?: readonly string[];
  reference: string;
  artifactDigest: string | null;
}

export type LinkStatus = 'present' | 'missing' | 'stale';

export interface OperationVerdict {
  operationId: string;
  acceptance: 'accepted' | 'incomplete';
  completion: 'complete' | 'incomplete';
  links: Record<ChainLinkKind, LinkStatus>;
  evidence: Record<string, LinkStatus>;
  reasons: string[];
}

const HEX = /^[0-9a-f]{40,64}$/;

export function artifactDigest(binding: ArtifactBinding | null): string | null {
  if (!binding) return null;
  if (!HEX.test(binding.treeHash) || !HEX.test(binding.catalogueDigest))
    return null;
  if (!/^[a-z0-9-]{1,32}$/.test(binding.environment)) return null;
  return createHash('sha256')
    .update(
      `bp-artifact-v1|${binding.treeHash}|${binding.catalogueDigest}|${binding.environment}`,
    )
    .digest('hex');
}

function sortLinks(links: readonly EvidenceLink[]): EvidenceLink[] {
  return [...links].sort((a, b) =>
    `${a.linkKind}|${a.evidenceKind ?? ''}|${a.reference}`.localeCompare(
      `${b.linkKind}|${b.evidenceKind ?? ''}|${b.reference}`,
    ),
  );
}

function statusOf(
  matching: readonly EvidenceLink[],
  current: string | null,
): LinkStatus {
  if (matching.length === 0) return 'missing';
  if (current === null) return 'stale';
  return matching.some((l) => l.artifactDigest === current)
    ? 'present'
    : 'stale';
}

export function requiredEvidenceKinds(
  links: readonly EvidenceLink[],
): EvidenceKind[] {
  const declared = new Set<EvidenceKind>(MANDATORY_EVIDENCE_KINDS);
  for (const link of links) {
    if (link.linkKind !== 'requirement') continue;
    for (const kind of link.declaredEvidenceKinds ?? []) {
      if ((EVIDENCE_KINDS as readonly string[]).includes(kind))
        declared.add(kind as EvidenceKind);
    }
  }
  return EVIDENCE_KINDS.filter((k) => declared.has(k));
}

/**
 * FR-009 / FR-010: acceptance requires every required evidence kind bound to
 * the CURRENT artifact. Missing authorization mutation or a missing/stale
 * artifact binding keeps it incomplete regardless of any other passing test.
 */
export function evaluateOperationEvidence(
  operationId: string,
  rawLinks: readonly EvidenceLink[],
  current: ArtifactBinding | null,
): Pick<OperationVerdict, 'acceptance' | 'evidence' | 'reasons'> {
  const links = sortLinks(
    rawLinks.filter((l) => l.operationId === operationId),
  );
  const digest = artifactDigest(current);
  const reasons: string[] = [];
  if (digest === null) reasons.push('artifact_binding_missing');
  const evidence: Record<string, LinkStatus> = {};
  for (const kind of requiredEvidenceKinds(links)) {
    const status = statusOf(
      links.filter((l) => l.linkKind === 'evidence' && l.evidenceKind === kind),
      digest,
    );
    evidence[kind] = status;
    if (status !== 'present') reasons.push(`evidence_${status}:${kind}`);
  }
  return {
    acceptance: reasons.length === 0 ? 'accepted' : 'incomplete',
    evidence,
    reasons,
  };
}

/**
 * FR-012 / FR-013: completion requires all seven chain links bound to the
 * current artifact AND accepted evidence. Deleting only the signal link or
 * only the recovery link makes the operation incomplete.
 */
export function evaluateCompletionChain(
  operationId: string,
  rawLinks: readonly EvidenceLink[],
  current: ArtifactBinding | null,
): OperationVerdict {
  const links = sortLinks(
    rawLinks.filter((l) => l.operationId === operationId),
  );
  const digest = artifactDigest(current);
  const accepted = evaluateOperationEvidence(operationId, links, current);
  const reasons = [...accepted.reasons];
  const chain = {} as Record<ChainLinkKind, LinkStatus>;
  for (const kind of CHAIN_LINK_KINDS) {
    const status = statusOf(
      links.filter((l) => l.linkKind === kind),
      digest,
    );
    chain[kind] = status;
    if (status !== 'present') reasons.push(`chain_${status}:${kind}`);
  }
  const unique = [...new Set(reasons)].sort();
  return {
    operationId,
    acceptance: accepted.acceptance,
    completion: unique.length === 0 ? 'complete' : 'incomplete',
    links: chain,
    evidence: accepted.evidence,
    reasons: unique,
  };
}

/** Non-evidence claims that MUST NOT change a verdict (FR-013). */
export interface NonEvidenceClaims {
  controllerReturned200?: boolean;
  ciGreen?: boolean;
  taskMarkedDone?: boolean;
}

export function evaluateCompletionIgnoringClaims(
  operationId: string,
  links: readonly EvidenceLink[],
  current: ArtifactBinding | null,
  _claims: NonEvidenceClaims,
): OperationVerdict {
  return evaluateCompletionChain(operationId, links, current);
}

/** Current build binding from non-secret release metadata (absent = none). */
export function currentArtifactBindingFromEnv(
  env: Record<string, string | undefined>,
): ArtifactBinding | null {
  const treeHash = env.BP_ARTIFACT_TREE_HASH;
  const catalogueDigest = env.BP_CATALOGUE_DIGEST;
  const environment = env.BP_RELEASE_ENVIRONMENT;
  if (!treeHash || !catalogueDigest || !environment) return null;
  return { treeHash, catalogueDigest, environment };
}
