import { Injectable, NotFoundException } from '@nestjs/common';
import { RetainedReportAudit } from './retained-report-audit.port';
import type { schoolGrantActor } from '../common/school-grant-actor.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { SyncRetainedReportListQueryDto } from './dto/sync-retained-report-list.dto';
import type { SyncRetainedReportCreateDto } from './dto/sync-retained-report-create.dto';
import { RETAINED_READ_KIND } from './retained-report-data.guard';
import { keepRetainedReport } from './retained-report-keep.helper';
import { retainedReportView } from './sync-retained-report.service';

type RetainedReportActor = ReturnType<typeof schoolGrantActor>;

/** FR-035: a grant holder's picker and audited open of its own snapshots. */
@Injectable()
export class SyncRetainedReportAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: RetainedReportAudit,
  ) {}

  private readable(actor: RetainedReportActor) {
    return {
      tenant_id: actor.tenantId,
      principal_id: actor.userId,
      organization_id: { in: actor.scope.organizationIds },
      report_kind: RETAINED_READ_KIND,
    };
  }

  /** The read and its audit fact commit together, before disclosure. */
  async read(reportId: string, actor: RetainedReportActor, now: Date) {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.sync_retained_reports.findFirst({
        where: { ...this.readable(actor), id: reportId },
      });
      if (!row) throw new NotFoundException('Record not found');
      const view = retainedReportView(row, now);
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          schoolId: row.organization_id,
          userId: actor.userId,
          action: 'READ',
          resourceType: 'sync.retained_report',
          resourceId: row.id,
        },
        { tx },
      );
      return view;
    });
  }

  /** J203/BM-345 (FR-032): see keepRetainedReport. */
  async retain(
    dto: SyncRetainedReportCreateDto,
    actor: RetainedReportActor,
    schoolId: string,
  ) {
    return this.prisma.$transaction((tx) =>
      keepRetainedReport(tx, this.audit, dto, actor, schoolId),
    );
  }

  async list(
    actor: RetainedReportActor,
    query: SyncRetainedReportListQueryDto,
  ) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.sync_retained_reports.findMany({
      where: {
        ...this.readable(actor),
        revoked_at: null,
        expires_at: { gt: new Date() },
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      select: { id: true, report_kind: true, as_of_observed_at: true },
      take: limit + 1,
    });
    // PROVISIONAL: picker shows the 100 most recent readable exports.
    const exports = await this.prisma.finance_exports.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: { in: actor.scope.organizationIds },
        created_by: actor.userId,
        revoked_at: null,
        download_expires_at: { gt: new Date() },
      },
      orderBy: [{ as_of: 'desc' }, { id: 'desc' }],
      select: { id: true, as_of: true },
      take: 100,
    });
    const items = rows.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET' as const,
      exports,
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }
}
