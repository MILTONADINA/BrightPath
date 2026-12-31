/** Feature 55 test fixtures for the evidence and completion evaluators. */
import {
  artifactDigest,
  CHAIN_LINK_KINDS,
  MANDATORY_EVIDENCE_KINDS,
  type ArtifactBinding,
  type EvidenceLink,
} from './api-provider-observability.helper';
import { evidenceLinkDigest } from './operation-evidence-publication.helper';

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

/** A binding for an older build: links bound to it are STALE now. */
export const STALE: ArtifactBinding = { ...CURRENT, treeHash: 'b'.repeat(40) };

type FindManyArgs = {
  where?: { operation_id?: { gt?: string; in?: string[] } };
  distinct?: string[];
  take?: number;
  select?: Record<string, unknown>;
};

/**
 * In-memory double of `operation_evidence_links.findMany` (keyset `gt`,
 * `in`, `distinct`, ordering by operation then id, and `take`). Records the
 * query arguments so a test can prove no stored verdict is read.
 */
export function evidenceLinksDouble(links: readonly EvidenceLink[]) {
  const rows = links.map((l, i) => {
    const row = {
      id: `link-${String(i).padStart(4, '0')}`,
      operation_id: l.operationId,
      link_kind: l.linkKind,
      evidence_kind: l.evidenceKind ?? null,
      declared_evidence_kinds: [...(l.declaredEvidenceKinds ?? [])],
      reference: l.reference,
      artifact_digest: l.artifactDigest,
    };
    // Validated positive read fixtures, not unreviewed legacy rows. J140's
    // writers separately prove real publication/result/expiry persistence.
    return { ...row, publication: { link_digest: evidenceLinkDigest(row) } };
  });
  const calls: FindManyArgs[] = [];
  const prisma = {
    operation_evidence_links: {
      findMany: (args: FindManyArgs) => {
        calls.push(args);
        const where = args.where?.operation_id;
        let out = rows.filter(
          (r) =>
            (where?.gt === undefined || r.operation_id > where.gt) &&
            (where?.in === undefined || where.in.includes(r.operation_id)),
        );
        out = [...out].sort(
          (a, b) =>
            a.operation_id.localeCompare(b.operation_id) ||
            a.id.localeCompare(b.id),
        );
        if (args.distinct) {
          const seen = new Set<string>();
          out = out.filter((r) => {
            if (seen.has(r.operation_id)) return false;
            seen.add(r.operation_id);
            return true;
          });
        }
        return Promise.resolve(out.slice(0, args.take ?? out.length));
      },
    },
  };
  return { prisma, calls };
}
