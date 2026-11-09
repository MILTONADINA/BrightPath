import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { processManualRefund } from './refund-process.helper';
import { decidePendingRefund } from './refund-decision.helper';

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
    const updated = await decidePendingRefund(this.prisma, {
      id,
      tenantId,
      approverId,
      status: 'approved',
      actorScope,
    });

    await this.auditService.logAwait({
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
    const updated = await decidePendingRefund(this.prisma, {
      id,
      tenantId,
      approverId,
      status: 'rejected',
      reason,
      actorScope,
    });

    await this.auditService.logAwait({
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
