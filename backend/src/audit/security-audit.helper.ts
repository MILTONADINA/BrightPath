import { PrismaService } from '../prisma/prisma.service';
import {
  AUDIT_EXPORT_LIMITS,
  AUDIT_REDACTION_POLICY_VERSION,
  auditChainScope,
  buildAuditExportManifest,
  canonicalJson,
  sha256Hex,
  type AuditCheckpointRef,
  type AuditExportManifest,
} from '../common/graph-security-audit-policy-helper';
import { readChainHead } from './audit-chain.helper';

/**
 * FR-002 stable snapshot cohort. A cohort is (tenant, scope, window, captured
 * upper sequence): it is a contiguous chain range so the artifact verifies on
 * its own; facts inside the range but outside the window or the requester's
 * school are exported as hash-only "withheld" links, never content. Facts
 * written after capture are excluded by the upper sequence. A capped cohort or
 * one with unsealed facts in the window is labelled PARTIAL with the declared
 * total (INV-TRUTH-007, INV-TRUTH-016); it is never presented as complete.
 * The caller seals pending facts and checkpoints the head BEFORE capture, so
 * every fact sealed is at or below the captured upper sequence.
 */

/** Upper bound of one redacted NDJSON entry (bounded columns), for the byte cap. */
export const AUDIT_MAX_ENTRY_BYTES = 1536;

export const AUDIT_EFFECTIVE_FACT_CAP = Math.min(
  AUDIT_EXPORT_LIMITS.maxFactsPerSnapshot,
  Math.floor(AUDIT_EXPORT_LIMITS.maxBytesPerSnapshot / AUDIT_MAX_ENTRY_BYTES),
);

export interface AuditCohortRequest {
  snapshotId: string;
  tenantId: string;
  organizationId: string | null;
  purpose: string;
  windowStart: Date;
  windowEnd: Date;
}

export interface AuditCohort {
  firstSequence: number | null;
  upperSequence: number;
  declaredTotal: number;
  manifest: AuditExportManifest;
}

/** Digest of the semantic request, bound to the intent id (idempotency). */
export function auditExportRequestDigest(
  body: Record<string, unknown>,
): string {
  return sha256Hex(canonicalJson(body));
}

async function boundaryFact(
  prisma: PrismaService,
  tenantId: string,
  where: Record<string, unknown>,
  direction: 'asc' | 'desc',
) {
  return prisma.audit_logs.findFirst({
    where: {
      tenant_id: tenantId,
      chain_scope: auditChainScope(tenantId),
      sequence: { not: null },
      ...where,
    },
    orderBy: { sequence: direction },
    select: { sequence: true, prev_hash: true, event_hash: true },
  });
}

export async function captureAuditCohort(
  prisma: PrismaService,
  request: AuditCohortRequest,
  checkpoint: AuditCheckpointRef,
  sign: (digest: string) => string,
): Promise<AuditCohort> {
  const { tenantId } = request;
  const head = await readChainHead(prisma, tenantId);
  const upper = Math.min(head.lastSequence, checkpoint.through_sequence);
  const window = { gte: request.windowStart, lte: request.windowEnd };
  const first = await boundaryFact(
    prisma,
    tenantId,
    { created_at: { gte: request.windowStart }, sequence: { lte: upper } },
    'asc',
  );
  const last = await boundaryFact(
    prisma,
    tenantId,
    { created_at: { lte: request.windowEnd }, sequence: { lte: upper } },
    'desc',
  );
  const unsealed = await prisma.audit_logs.count({
    where: {
      tenant_id: tenantId,
      sequence: null,
      fact_class: 'AUTHORITATIVE',
      created_at: window,
    },
  });
  const firstSeq = first?.sequence != null ? Number(first.sequence) : null;
  const lastSeq = last?.sequence != null ? Number(last.sequence) : null;
  const rangeSize =
    firstSeq !== null && lastSeq !== null && lastSeq >= firstSeq
      ? lastSeq - firstSeq + 1
      : 0;
  const factCount = Math.min(rangeSize, AUDIT_EFFECTIVE_FACT_CAP);
  const exportLast = factCount ? (firstSeq as number) + factCount - 1 : null;
  const headRow =
    exportLast === null
      ? null
      : exportLast === lastSeq
        ? last
        : await boundaryFact(prisma, tenantId, { sequence: exportLast }, 'asc');
  const declaredTotal = rangeSize + unsealed;
  const manifest = buildAuditExportManifest(
    {
      snapshot_id: request.snapshotId,
      chain_scope: auditChainScope(tenantId),
      tenant_id: tenantId,
      organization_id: request.organizationId,
      purpose: request.purpose,
      window_start: request.windowStart.toISOString(),
      window_end: request.windowEnd.toISOString(),
      upper_sequence: upper,
      policy_version: AUDIT_REDACTION_POLICY_VERSION,
      first_sequence: factCount ? firstSeq : null,
      last_sequence: exportLast,
      first_prev_hash: factCount ? (first?.prev_hash ?? null) : null,
      head_hash: headRow?.event_hash ?? null,
      fact_count: factCount,
      declared_total: declaredTotal,
      checkpoint: {
        id: checkpoint.id,
        through_sequence: checkpoint.through_sequence,
        head_hash: checkpoint.head_hash,
      },
      created_at: new Date().toISOString(),
    },
    sign,
  );
  return {
    firstSequence: factCount ? firstSeq : null,
    upperSequence: upper,
    declaredTotal,
    manifest,
  };
}
