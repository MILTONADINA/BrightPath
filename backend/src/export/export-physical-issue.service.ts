import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  buildPhysicalIssueReceipt,
  type PhysicalIssueReceipt,
} from './export-delivery-notice.helper';
import {
  exportOrganizationWhere,
  exportRequestScope,
  isUniqueViolation,
} from './export-lifecycle-common.helper';

/**
 * FR-016: FIRST_SCHOOL_PORTAL_V1 enables no physical issue (exports are
 * disabled, OWNER-EXPORT-001 Option A). A later profile that enables it changes
 * this value through release admission, never through a request parameter.
 */
export const PHYSICAL_ISSUE_ENABLED_IN_PROFILE = false;

export interface PhysicalIssueView extends PhysicalIssueReceipt {
  export_id: string;
}

/**
 * FR-016 / US-52.3: records the custody receipt of a physical issue of a READY
 * export to one confirmed recipient. Every read predicates tenant and the
 * caller's school scope; a replay for the same recipient returns the recorded
 * receipt instead of a second one.
 */
@Injectable()
export class ExportPhysicalIssueService {
  constructor(private readonly prisma: PrismaService) {}

  async recordPhysicalIssue(
    userId: string,
    tenantId: string,
    exportId: string,
    recipientId: string,
    now: Date = new Date(),
    enabled: boolean = PHYSICAL_ISSUE_ENABLED_IN_PROFILE,
  ): Promise<PhysicalIssueView> {
    if (!enabled) {
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available in this release.',
      );
    }
    const scope = await exportRequestScope(this.prisma, tenantId, userId);
    const job = await this.prisma.export_jobs.findFirst({
      where: {
        id: exportId,
        tenant_id: tenantId,
        ...exportOrganizationWhere(scope),
      },
    });
    if (!job) throw new NotFoundException();
    if (job.state !== 'READY') {
      throw new DomainException(
        ErrorCode.EXPORT_STATE_CONFLICT,
        'Only a ready export can be issued physically.',
      );
    }
    const recipient = await this.prisma.export_recipients.findFirst({
      where: {
        tenant_id: tenantId,
        export_id: exportId,
        recipient_id: recipientId,
      },
    });
    const recipientConfirmed = Boolean(
      recipient?.confirmed_at && !recipient.revoked_at,
    );
    if (!recipientConfirmed) {
      throw new DomainException(
        ErrorCode.EXPORT_RECIPIENT_MISMATCH,
        'The recipient is not confirmed for this export.',
      );
    }
    const receipt = buildPhysicalIssueReceipt({
      enabled,
      recipientId,
      recipientConfirmed,
      issuedBy: userId,
      issuedAt: now,
    });
    try {
      await this.prisma.export_physical_issues.create({
        data: {
          tenant_id: tenantId,
          organization_id: job.organization_id,
          export_id: exportId,
          recipient_id: recipientId,
          issued_by: userId,
          issued_at: now,
        },
      });
      return { export_id: exportId, ...receipt };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const recorded = await this.prisma.export_physical_issues.findFirst({
        where: {
          tenant_id: tenantId,
          export_id: exportId,
          recipient_id: recipientId,
        },
      });
      if (!recorded) throw error;
      return {
        export_id: exportId,
        ...receipt,
        issuedAt: recorded.issued_at.toISOString(),
      };
    }
  }
}
