import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { calculateGpaSummary } from './grades-academic.helper';

export interface GpaProjectionAppend {
  tenantId: string;
  userId: string;
  studentId: string;
  intentId: string;
  ruleVersionNo: number;
  address: string;
  sourceCount: number;
  summary: ReturnType<typeof calculateGpaSummary>;
}

/**
 * FR-009 / US-90.5: appends the next projection version in one transaction. An
 * unchanged content address returns the latest version and writes nothing. A changed
 * address appends version n+1 that names version n as its supersedes link, with the
 * audit row in the same transaction. A concurrent winner surfaces as P2002 to the
 * caller, which turns it into an explicit conflict.
 */
export function appendGpaProjectionVersion(
  prisma: PrismaService,
  audit: AuditService,
  next: GpaProjectionAppend,
) {
  return prisma.$transaction(async (tx) => {
    const latest = await tx.gpa_projections.findFirst({
      where: { tenant_id: next.tenantId, student_id: next.studentId },
      orderBy: { version_no: 'desc' },
    });
    if (latest && latest.content_address === next.address) return latest;
    const row = await tx.gpa_projections.create({
      data: {
        tenant_id: next.tenantId,
        student_id: next.studentId,
        version_no: (latest?.version_no ?? 0) + 1,
        intent_id: next.intentId,
        rule_version_no: next.ruleVersionNo,
        content_address: next.address,
        source_count: next.sourceCount,
        gpa: new Prisma.Decimal(next.summary.cumulativeGpa),
        total_credits: new Prisma.Decimal(next.summary.totalCredits),
        total_grade_points: new Prisma.Decimal(next.summary.totalGradePoints),
        supersedes: latest?.id ?? null,
        created_by: next.userId,
      },
    });
    await audit.logAwait(
      {
        tenantId: next.tenantId,
        userId: next.userId,
        action: 'CREATE',
        resourceType: 'GpaProjection',
        resourceId: row.id,
        changes: {
          version_no: row.version_no,
          content_address: next.address,
          supersedes: latest?.id ?? null,
        },
      },
      { tx },
    );
    return row;
  });
}
