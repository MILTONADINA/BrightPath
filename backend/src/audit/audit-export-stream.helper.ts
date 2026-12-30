import { PrismaService } from '../prisma/prisma.service';
import {
  auditChainScope,
  redactAuditFactForExport,
  verifyAuditChain,
  type AuditCheckpointRef,
  type AuditExportManifest,
  type AuditVerification,
  type ExportedAuditEntry,
  type RawAuditFactRow,
} from '../common/graph-security-audit-policy-helper';
import { readAuditChainPage } from './audit-chain.helper';

/**
 * FR-005 / FR-006 / FR-012: bounded artifact streaming. The whole cohort is
 * verified in bounded pages BEFORE the first byte is released ("tamper
 * detected during an export: no partial artifact"), then streamed again as
 * redacted NDJSON in the same bounded pages; nothing is built in memory.
 */
export const AUDIT_STREAM_PAGE = 500;

interface CohortScope {
  tenantId: string;
  /** True for a SCHOOL export; then only facts of `schoolId` are disclosed. */
  schoolScoped: boolean;
  /** schools.id of the leaf (audit_logs.school_id is schools.id), or null. */
  schoolId: string | null;
  windowStart: Date;
  windowEnd: Date;
}

type ChainRow = Awaited<ReturnType<typeof readAuditChainPage>>[number];

function toEntry(row: ChainRow, scope: CohortScope): ExportedAuditEntry {
  const sequence = Number(row.sequence);
  const inWindow =
    row.created_at.getTime() >= scope.windowStart.getTime() &&
    row.created_at.getTime() <= scope.windowEnd.getTime();
  const inScope =
    !scope.schoolScoped ||
    (scope.schoolId !== null && row.school_id === scope.schoolId);
  if (!inWindow || !inScope) {
    return {
      withheld: true,
      sequence,
      prev_hash: row.prev_hash as string,
      event_hash: row.event_hash as string,
    };
  }
  return redactAuditFactForExport({
    ...(row as unknown as RawAuditFactRow),
    sequence,
    prev_hash: row.prev_hash as string,
    event_hash: row.event_hash as string,
  });
}

async function* cohortEntries(
  prisma: PrismaService,
  manifest: AuditExportManifest,
  scope: CohortScope,
  mayContinue?: () => Promise<boolean>,
): AsyncGenerator<ExportedAuditEntry> {
  if (manifest.first_sequence === null || manifest.last_sequence === null)
    return;
  let next = manifest.first_sequence;
  while (next <= manifest.last_sequence) {
    const boundary = next > manifest.first_sequence;
    if (boundary && mayContinue && !(await mayContinue())) return;
    const rows = await readAuditChainPage(
      prisma,
      scope.tenantId,
      next,
      manifest.last_sequence,
      AUDIT_STREAM_PAGE,
    );
    if (rows.length === 0) return;
    for (const row of rows) yield toEntry(row, scope);
    next = Number(rows[rows.length - 1].sequence) + 1;
  }
}

/**
 * Streams the cohort through the verifier page by page, carrying the running
 * link so memory stays bounded, and returns the first break or VERIFIED.
 */
export async function verifyAuditCohort(
  prisma: PrismaService,
  manifest: AuditExportManifest,
  scope: CohortScope,
  checkpoint: AuditCheckpointRef | null,
  verifySignature: (payload: string, signature: string) => boolean,
  mode: 'LIVE' | 'ARTIFACT' = 'ARTIFACT',
): Promise<AuditVerification> {
  const page: ExportedAuditEntry[] = [];
  let expectedFirst = manifest.first_sequence ?? 1;
  let expectedPrev = manifest.first_prev_hash ?? undefined;
  let total = 0;
  const flush = (final: boolean): AuditVerification => {
    const result = verifyAuditChain(page, {
      chainScope: auditChainScope(scope.tenantId),
      mode,
      expectedFirstSequence: expectedFirst,
      expectedFirstPrevHash: expectedPrev,
      ...(final
        ? {
            expectedCount:
              total + page.length === manifest.fact_count
                ? undefined
                : manifest.fact_count,
            expectedLastSequence: manifest.last_sequence ?? undefined,
            expectedHeadHash: manifest.head_hash ?? undefined,
          }
        : {}),
      checkpoint: final && manifest.fact_count > 0 ? checkpoint : null,
      verifySignature,
    });
    if (result.status === 'VERIFIED' && page.length) {
      expectedFirst = page[page.length - 1].sequence + 1;
      expectedPrev = result.head_hash;
      total += page.length;
    }
    page.length = 0;
    return result;
  };
  for await (const entry of cohortEntries(prisma, manifest, scope)) {
    page.push(entry);
    if (page.length === AUDIT_STREAM_PAGE) {
      // Keep the newest entry back so the final flush always carries the
      // manifest tail and checkpoint checks.
      const held = page.pop() as ExportedAuditEntry;
      const partial = flush(false);
      if (partial.status === 'BROKEN') return partial;
      page.push(held);
    }
  }
  const result = flush(true);
  if (result.status === 'VERIFIED') {
    return {
      status: 'VERIFIED',
      fact_count: total,
      head_hash: result.head_hash,
    };
  }
  return result;
}

/** The NDJSON body: manifest line, entry lines, then a trailer line. */
export type AuditCohortScope = CohortScope;

export async function* auditExportNdjson(
  prisma: PrismaService,
  manifest: AuditExportManifest,
  scope: CohortScope,
  mayContinue: () => Promise<boolean>,
): AsyncGenerator<string> {
  yield `${JSON.stringify({ type: 'manifest', manifest })}\n`;
  let count = 0;
  let stopped = false;
  const atBoundary = async () => {
    stopped = !(await mayContinue());
    return !stopped;
  };
  for await (const entry of cohortEntries(
    prisma,
    manifest,
    scope,
    atBoundary,
  )) {
    count += 1;
    yield `${JSON.stringify({ type: 'fact', entry })}\n`;
  }
  // A stopped artifact never carries the line that marks a complete one.
  yield stopped
    ? `${JSON.stringify({ type: 'stopped', fact_count: count })}\n`
    : `${JSON.stringify({ type: 'end', fact_count: count, completeness: manifest.completeness })}\n`;
}
