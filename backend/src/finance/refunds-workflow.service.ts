import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class RefundsWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => AuditService))
    private readonly auditService: AuditService,
  ) {}

  /**
   * Approve a pending refund.
   */
  async approve(id: string, tenantId: string, approverId: string) {
    const refund = await this.prisma.refunds.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status !== 'pending') {
      throw new BadRequestException(
        `Cannot approve refund with status '${refund.status}'. Only pending refunds can be approved.`,
      );
    }

    const updated = await this.prisma.refunds.update({
      where: { id },
      data: {
        status: 'approved',
        approved_by: approverId,
        updated_at: new Date(),
      },
    });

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

  /**
   * Reject a pending refund.
   */
  async reject(
    id: string,
    tenantId: string,
    approverId: string,
    reason?: string,
  ) {
    const refund = await this.prisma.refunds.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status !== 'pending') {
      throw new BadRequestException(
        `Cannot reject refund with status '${refund.status}'. Only pending refunds can be rejected.`,
      );
    }

    const updated = await this.prisma.refunds.update({
      where: { id },
      data: {
        status: 'rejected',
        approved_by: approverId,
        reason: reason
          ? `${refund.reason} | Rejection: ${reason}`
          : refund.reason,
        updated_at: new Date(),
      },
    });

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
  async process(id: string, tenantId: string, processedBy: string) {
    return this.prisma.$transaction(async (tx) => {
      const refund = await tx.refunds.findFirst({
        where: { id, tenant_id: tenantId, deleted_at: null },
        include: { payments: true },
      });
      if (!refund) throw new NotFoundException('Refund not found');
      if (refund.status !== 'approved') {
        throw new BadRequestException(
          `Cannot process refund with status '${refund.status}'. Only approved refunds can be processed.`,
        );
      }

      const updated = await tx.refunds.update({
        where: { id },
        data: {
          status: 'processed',
          processed_date: new Date(),
          updated_at: new Date(),
        },
      });

      this.auditService.log({
        tenantId,
        userId: processedBy,
        action: 'UPDATE',
        resourceType: 'Refund',
        resourceId: id,
        changes: {
          action: 'process',
          previousStatus: 'approved',
          amount: Number(refund.amount),
          paymentId: refund.payment_id,
        },
      });
      return updated;
    });
  }
}
