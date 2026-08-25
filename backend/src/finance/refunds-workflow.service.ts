import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { claimPendingRefund } from './refund-claim';
import { AuditService } from '../audit/audit.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { refundOrganizationWhere } from './finance-organization-scope.helper';
import { processManualRefund } from './refund-process.helper';

@Injectable()
export class RefundsWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => AuditService))
    private readonly auditService: AuditService,
  ) {}

  /** Approve a pending refund. */
  async approve(
    id: string,
    tenantId: string,
    approverId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const refund = await this.prisma.refunds.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...refundOrganizationWhere(actorScope),
      },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status !== 'pending') {
      throw new BadRequestException(
        `Cannot approve refund with status '${refund.status}'. Only pending refunds can be approved.`,
      );
    }

    // TOCTOU: the status check above is advisory. Atomic compare-and-set on the
    // source state — see claimPendingRefund (409 on a concurrent decision).
    const updated = await claimPendingRefund(
      this.prisma,
      id,
      tenantId,
      {
        status: 'approved',
        approved_by: approverId,
        updated_at: new Date(),
      },
      actorScope,
    );

    this.auditService.log({
      tenantId,
      userId: approverId,
      action: 'UPDATE',
      resourceType: 'Refund',
      resourceId: id,
      changes: { action: 'approve', previousStatus: 'pending' },
    });
    return updated;
  }

  /** Reject a pending refund. */
  async reject(
    id: string,
    tenantId: string,
    approverId: string,
    reason?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const refund = await this.prisma.refunds.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...refundOrganizationWhere(actorScope),
      },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status !== 'pending') {
      throw new BadRequestException(
        `Cannot reject refund with status '${refund.status}'. Only pending refunds can be rejected.`,
      );
    }

    // TOCTOU: atomic compare-and-set on the source state — see approve().
    const updated = await claimPendingRefund(
      this.prisma,
      id,
      tenantId,
      {
        status: 'rejected',
        approved_by: approverId,
        reason: reason
          ? `${refund.reason} | Rejection: ${reason}`
          : refund.reason,
        updated_at: new Date(),
      },
      actorScope,
    );

    this.auditService.log({
      tenantId,
      userId: approverId,
      action: 'UPDATE',
      resourceType: 'Refund',
      resourceId: id,
      changes: {
        action: 'reject',
        previousStatus: 'pending',
        rejectionReason: reason,
      },
    });
    return updated;
  }

  /**
   * Process an approved refund.
   */
  async process(
    id: string,
    tenantId: string,
    processedBy: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return processManualRefund(
      this.prisma,
      this.auditService,
      id,
      tenantId,
      processedBy,
      actorScope,
    );
  }
}
