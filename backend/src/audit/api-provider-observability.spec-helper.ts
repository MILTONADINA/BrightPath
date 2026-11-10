/** Feature 55 test fixtures for the evidence and completion evaluators. */
import {
  artifactDigest,
  CHAIN_LINK_KINDS,
  MANDATORY_EVIDENCE_KINDS,
  type ArtifactBinding,
  type EvidenceLink,
} from './api-provider-observability.helper';

export const OP = 'students.create';

export const CURRENT: ArtifactBinding = {
  treeHash: 'a'.repeat(40),
  catalogueDigest: 'c'.repeat(64),
  environment: 'staging',
};

/** A passing trace: every chain link and mandatory evidence kind, current. */
export function passingTrace(
  binding: ArtifactBinding = CURRENT,
): EvidenceLink[] {
  const digest = artifactDigest(binding);
  const chain: EvidenceLink[] = CHAIN_LINK_KINDS.filter(
    (k) => k !== 'evidence',
  ).map((kind) => ({
    operationId: OP,
    linkKind: kind,
    reference: `${kind}-ref`,
    artifactDigest: digest,
  }));
  const evidence: EvidenceLink[] = MANDATORY_EVIDENCE_KINDS.map((kind) => ({
    operationId: OP,
    linkKind: 'evidence',
    evidenceKind: kind,
    reference: `${kind}-proof`,
    artifactDigest: digest,
  }));
  return [...chain, ...evidence];
}
