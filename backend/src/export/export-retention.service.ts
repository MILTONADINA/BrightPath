import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  exportOrganizationWhere,
  exportRequestScope,
  isUniqueViolation,
} from './export-lifecycle-common.helper';
import {
  FIRST_SCHOOL_PORTAL_V1_RETENTION,
  offlineReportAction,
  retainReport,
  type OfflineReportAction,
  type ReleaseRetentionProfile,
} from './retained-report-policy.helper';

export type OfflineViewResult = { export_id: string } & OfflineReportAction;

export interface RetainedReportView {
  export_id: string;
  as_of: string;
  expires_at: string;
}

/**
 * FR-017 / BP-EXPORT-RETRIEVE-001: retaining an encrypted report for offline
 * viewing is refused unless the release profile approves it (V1 approves none).
 * Every read and write predicates tenant and the caller's school scope. The
 * offline view never renews read authority.
 */
@Injectable()
export class ExportRetentionService {
  constructor(private readonly prisma: PrismaService) {}

  async retain(
    userId: string,
    tenantId: string,
    exportId: string,
    profile: ReleaseRetentionProfile = FIRST_SCHOOL_PORTAL_V1_RETENTION,
  ): Promise<RetainedReportView> {
    if (!profile.retainedOfflineReportsApproved) {
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available in this release.',
      );
    }
    const job = await this.readScopedJob(userId, tenantId, exportId);
    if (job.state !== 'READY') {
      throw new DomainException(
        ErrorCode.EXPORT_STATE_CONFLICT,
        'Only a ready export can be retained.',
      );
    }
    if (!job.as_of || !job.retain_until) {
      throw new DomainException(
        ErrorCode.EXPORT_STATE_CONFLICT,
        'The export has no as-of identity or retention end.',
      );
    }
    const record = retainReport(profile, {
      reportId: exportId,
      asOf: job.as_of,
      expiresAt: job.retain_until,
      revokedAt: null,
    });
    try {
      await this.prisma.export_retained_reports.create({
        data: {
          tenant_id: tenantId,
          organization_id: job.organization_id,
          export_id: exportId,
          as_of: record.asOf,
          expires_at: record.expiresAt,
        },
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new DomainException(
        ErrorCode.EXPORT_STATE_CONFLICT,
        'This export is already retained.',
      );
    }
    return {
      export_id: exportId,
      as_of: record.asOf.toISOString(),
      expires_at: record.expiresAt.toISOString(),
    };
  }

  /**
   * Offline viewing decision: VIEW shows the as-of identity; expiry, revocation
   * or an unapproved profile locks the copy with PURGE. A revoked export locks
   * even when the retained row was never stamped; the retained row is read with
   * the same tenant and school predicates as the export.
   */
  async offlineView(
    userId: string,
    tenantId: string,
    exportId: string,
    now: Date = new Date(),
    profile: ReleaseRetentionProfile = FIRST_SCHOOL_PORTAL_V1_RETENTION,
  ): Promise<OfflineViewResult> {
    const job = await this.readScopedJob(userId, tenantId, exportId);
    const scope = await exportRequestScope(this.prisma, tenantId, userId);
    const row = await this.prisma.export_retained_reports.findFirst({
      where: {
        tenant_id: tenantId,
        export_id: exportId,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: [...scope.organizationIds] } }),
      },
    });
    if (!row) throw new NotFoundException();
    const revokedAt =
      job.state === 'REVOKED_FOR_FUTURE_ACCESS'
        ? job.state_changed_at
        : row.revoked_at;
    return {
      export_id: exportId,
      ...offlineReportAction({
        profile,
        record: {
          reportId: exportId,
          asOf: row.as_of,
          expiresAt: row.expires_at,
          revokedAt,
        },
        now,
      }),
    };
  }

  private async readScopedJob(
    userId: string,
    tenantId: string,
    exportId: string,
  ) {
    const scope = await exportRequestScope(this.prisma, tenantId, userId);
    const job = await this.prisma.export_jobs.findFirst({
      where: {
        id: exportId,
        tenant_id: tenantId,
        ...exportOrganizationWhere(scope),
      },
    });
    if (!job) throw new NotFoundException();
    return job;
  }
}
