import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { processManualRefund } from './refund-process.helper';
import { decidePendingRefund } from './refund-decision.helper';

@Injectable()
export class RefundsWorkflowService {
  constructor(private readonly prisma: PrismaService) {}

  /** Approve a pending refund. */
  async approve(
    id: string,
    tenantId: string,
    approverId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return decidePendingRefund(this.prisma, {
      id,
      tenantId,
      approverId,
      status: 'approved',
      actorScope,
    });
  }

  /** Reject a pending refund. */
  async reject(
    id: string,
    tenantId: string,
    approverId: string,
    reason?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return decidePendingRefund(this.prisma, {
      id,
      tenantId,
      approverId,
      status: 'rejected',
      reason,
      actorScope,
    });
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
      id,
      tenantId,
      processedBy,
      actorScope,
    );
  }
}
