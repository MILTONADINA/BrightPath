import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { sync_retained_reports } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  resolveActorOrganizationScope,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

/**
 * What an authorized offline viewer learns about a retained report. The
 * read never renews authority and never implies that the data is current:
 * `readAuthority` is always `NOT_RENEWED` and `currentDataImplied` is `false`.
 */
export interface SyncRetainedReportView {
  reportId: string;
  reportKind: string;
  asOfIdentity: string;
  asOfObservedAt: string;
  expiresAt: string;
  readAuthority: 'NOT_RENEWED';
  currentDataImplied: false;
}

/**
 * BP-OFFLINE-DOCUMENT-CUSTODY-001 (FR-005). A retained report is readable only
 * by its own principal, inside the tenant and the principal's school scope
 * (ADR-006), and only before its expiry and without a revocation. Revocation
 * and expiry answer typed lock errors, which tell the client to purge its copy.
 * The clock is the server clock passed in by the caller, never the client's.
 */
@Injectable()
export class SyncRetainedReportService {
  constructor(private readonly prisma: PrismaService) {}

  /** J203/A5: existing snapshots remain readable; no new custody period is invented. */
  retain(): never {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'Not available: retained-report retention and lawful basis await counsel.',
      {
        operation: 'sync.retained-report.create',
        reason: 'COUNSEL_POLICY_REQUIRED',
      },
    );
  }

  async read(
    reportId: string,
    tenantId: string,
    principalId: string,
    now: Date,
  ): Promise<SyncRetainedReportView> {
    const scope = await resolveActorOrganizationScope(
      this.prisma,
      tenantId,
      principalId,
    );
    // Tenant, principal and school predicates in the lookup itself: a report
    // of another principal, tenant or school is the same absent row (404).
    const report = await this.prisma.sync_retained_reports.findFirst({
      where: {
        id: reportId,
        tenant_id: tenantId,
        principal_id: principalId,
        ...schoolPredicate(scope),
      },
    });
    if (!report) throw new NotFoundException('Record not found');
    return retainedReportView(report, now);
  }
}

export function retainedReportView(
  report: sync_retained_reports,
  now: Date,
): SyncRetainedReportView {
  if (report.revoked_at) {
    throw new DomainException(
      ErrorCode.SYNC_REPORT_REVOKED,
      'Retained report access was revoked; purge the local copy',
    );
  }
  if (report.expires_at.getTime() <= now.getTime()) {
    throw new DomainException(
      ErrorCode.SYNC_REPORT_EXPIRED,
      'Retained report expired; purge the local copy',
    );
  }
  return {
    reportId: report.id,
    reportKind: report.report_kind,
    asOfIdentity: report.as_of_identity,
    asOfObservedAt: report.as_of_observed_at.toISOString(),
    expiresAt: report.expires_at.toISOString(),
    readAuthority: 'NOT_RENEWED',
    currentDataImplied: false,
  };
}

/** Tenant-wide authority adds nothing; a school-scoped actor is confined. */
function schoolPredicate(
  scope: ActorOrganizationScope,
): Record<string, unknown> {
  if (scope.tenantWide) return {};
  return { organization_id: { in: scope.organizationIds } };
}
