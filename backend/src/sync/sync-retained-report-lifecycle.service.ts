import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { RETAINED_READ_KIND } from './retained-report-data.guard';
import { retainedReportView } from './sync-retained-report.service';
import type {
  SyncRetainedReportCreateDto,
  SyncRetainedReportListQueryDto,
} from './dto/sync-retained-report-lifecycle.dto';

export interface RetainedReportActor {
  tenantId: string;
  userId: string;
  scope: ActorOrganizationScope;
}

const HOUR_MS = 3_600_000;

/**
 * BP-OFFLINE-DOCUMENT-CUSTODY-001: create, list and revoke retained reports.
 * A report is retained for the caller only; its expiry is server computed.
 */
@Injectable()
export class SyncRetainedReportLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(actor: RetainedReportActor, dto: SyncRetainedReportCreateDto) {
    this.assertSchool(actor.scope, dto.organizationId);
    const now = new Date();
    const observed = new Date(dto.asOfObservedAt);
    if (observed.getTime() > now.getTime()) {
      throw new BadRequestException('asOfObservedAt must not be in the future');
    }
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.sync_retained_reports.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: dto.organizationId,
          principal_id: actor.userId,
          report_kind: dto.reportKind,
          as_of_identity: dto.asOfIdentity,
          as_of_observed_at: observed,
          expires_at: new Date(now.getTime() + dto.ttlHours * HOUR_MS),
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.userId,
          action: 'CREATE',
          resourceType: 'sync.retained_report',
          resourceId: row.id,
          schoolId: row.organization_id,
        },
        { tx },
      );
      return row;
    });
  }

  private readable(actor: RetainedReportActor) {
    return {
      tenant_id: actor.tenantId,
      principal_id: actor.userId,
      organization_id: { in: actor.scope.organizationIds },
      report_kind: RETAINED_READ_KIND,
    };
  }

  async read(reportId: string, actor: RetainedReportActor, now: Date) {
    const row = await this.prisma.sync_retained_reports.findFirst({
      where: { ...this.readable(actor), id: reportId },
    });
    if (!row) throw new NotFoundException('Record not found');
    const view = retainedReportView(row, now);
    await this.audit.logAwait({
      tenantId: actor.tenantId,
      schoolId: row.organization_id,
      userId: actor.userId,
      action: 'READ',
      resourceType: 'sync.retained_report',
      resourceId: row.id,
    });
    return view;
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
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  /** Ends a retained report: its owner or a grant holder at its school. */
  async revoke(actor: RetainedReportActor, reportId: string) {
    const where = {
      id: reportId,
      tenant_id: actor.tenantId,
      organization_id: { in: actor.scope.organizationIds },
    };
    return this.prisma.$transaction(async (tx) => {
      const changed = await tx.sync_retained_reports.updateMany({
        where: { ...where, revoked_at: null },
        data: { revoked_at: new Date() },
      });
      const row = await tx.sync_retained_reports.findFirst({ where });
      if (!row) throw new NotFoundException('Record not found');
      if (changed.count === 0) {
        throw new ConflictException({
          code: 'SYNC.REPORT.ALREADY_REVOKED',
          message: 'The retained report is already revoked',
        });
      }
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.userId,
          action: 'UPDATE',
          resourceType: 'sync.retained_report',
          resourceId: row.id,
          schoolId: row.organization_id,
        },
        { tx },
      );
      return row;
    });
  }

  private assertSchool(scope: ActorOrganizationScope, id: string): void {
    if (!scope.organizationIds.includes(id)) {
      throw new NotFoundException('Record not found');
    }
  }
}
