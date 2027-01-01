import { Injectable, NotFoundException } from '@nestjs/common';
import { RetainedReportAudit } from './retained-report-audit.port';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { schoolGrantActor } from '../common/school-grant-actor.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { SyncRetainedReportListQueryDto } from './dto/sync-retained-report-list.dto';
import type { SyncRetainedReportCreateDto } from './dto/sync-retained-report-create.dto';
import { RETAINED_READ_KIND } from './retained-report-data.guard';
import { ruleSchool } from './retention-rule.helper';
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

  /**
   * J203/BM-345 (FR-032): the live rule is read in the same transaction as
   * the write, which sets the expiry from it and stores its version. A
   * refusal before the first write carries provenNoEffect, so the same
   * idempotency key works again once the cause is gone.
   */
  async retain(
    dto: SyncRetainedReportCreateDto,
    actor: RetainedReportActor,
    now: Date,
  ) {
    const schoolId = ruleSchool(actor);
    return this.prisma.$transaction(async (tx) => {
      const rule = await beforeWrite(async () => {
        const live = await tx.sync_retention_rules.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: schoolId,
            state: 'live',
          },
          orderBy: { version: 'desc' },
        });
        if (!live) {
          throw new DomainException(
            ErrorCode.RELEASE_OPERATION_DISABLED,
            'Not available: the school has no published retention rule.',
            {
              operation: 'sync.retained-report.create',
              reason: 'COUNSEL_POLICY_REQUIRED',
            },
          );
        }
        return live;
      });
      const row = await tx.sync_retained_reports.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: schoolId,
          principal_id: actor.userId,
          report_kind: dto.report_kind,
          as_of_identity: dto.as_of_identity,
          as_of_observed_at: now,
          expires_at: new Date(now.getTime() + rule.period_days * 86_400_000),
          retention_rule_version: rule.version,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          schoolId,
          userId: actor.userId,
          action: 'CREATE',
          resourceType: 'sync.retained_report',
          resourceId: row.id,
        },
        { tx },
      );
      return retainedReportView(row, now);
    });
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
    const items = rows.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET' as const,
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }
}
