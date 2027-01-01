import type { PrismaService } from '../../prisma/prisma.service';
import type { RecordFamily, RecordScope } from './lms-record.family';
import { RECORD_RULES } from './lms-record.rules';

const PAGE = 25;

/** Drafts and published history of the acting school, newest first. */
export function recordHistory(
  prisma: PrismaService,
  scope: RecordScope,
  family: RecordFamily,
  after?: string,
) {
  const school = {
    tenant_id: scope.tenantId,
    organization_id: scope.schoolId,
    family,
  };
  return prisma.$transaction(async (tx) => {
    const probe = await tx.lms_evidence_drafts.findMany({
      where: { ...school, seq: after ? { lt: BigInt(after) } : undefined },
      orderBy: { seq: 'desc' },
      take: PAGE + 1,
    });
    const rows = probe.slice(0, PAGE);
    const newest = await tx.lms_evidence_drafts.groupBy({
      by: ['subject_key'],
      where: {
        ...school,
        subject_key: { in: rows.map((r) => r.subject_key) },
      },
      _max: { seq: true },
    });
    const labels = await RECORD_RULES[family].labels(tx, scope, rows);
    return {
      pagination: 'LIVE_KEYSET' as const,
      items: rows.map((row, index) => ({
        id: row.id,
        action: row.action,
        summary: labels[index],
        reason: row.reason,
        evidenceRef: row.evidence_ref,
        baseVersion: row.base_version,
        version: row.result_version,
        draftedByMe: row.drafted_by === scope.personId,
        newest: newest.some(
          (n) => n.subject_key === row.subject_key && n._max.seq === row.seq,
        ),
      })),
      nextAfter: probe.length > PAGE ? String(rows[rows.length - 1].seq) : null,
    };
  });
}
