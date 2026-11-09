import { Inject, Injectable, forwardRef } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { decidePaymentReversal } from './payment-reversal-decision.helper';
import { requestPaymentReversal } from './payment-reversal-request.helper';

/** BP-PAYMENT-REVERSAL-001: governed reversal of one manual payment (LB-06-F04). */
@Injectable()
export class PaymentReversalService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => AuditService))
    private readonly auditService: AuditService,
  ) {}

  async request(
    tenantId: string,
    paymentId: string,
    requestedBy: string,
    idempotencyKey: string,
    reason: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const { row, replayed } = await requestPaymentReversal(this.prisma, {
      tenantId,
      paymentId,
      reason,
      idempotencyKey,
      requestedBy,
      actorScope,
    });
    if (!replayed) {
      await this.auditService.logAwait({
        tenantId,
        userId: requestedBy,
        action: 'CREATE',
        resourceType: 'PaymentReversal',
        resourceId: row.id,
        changes: { status: 'requested', amount: String(row.amount) },
      });
    }
    return row;
  }

  async approve(
    tenantId: string,
    id: string,
    approverId: string,
    note: string | null,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.decide(tenantId, id, approverId, 'applied', note, actorScope);
  }

  async reject(
    tenantId: string,
    id: string,
    deciderId: string,
    note: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.decide(tenantId, id, deciderId, 'rejected', note, actorScope);
  }

  private async decide(
    tenantId: string,
    id: string,
    deciderId: string,
    decision: 'applied' | 'rejected',
    note: string | null,
    actorScope?: ActorOrganizationScope,
  ) {
    const { row, replayed } = await decidePaymentReversal(this.prisma, {
      tenantId,
      id,
      deciderId,
      decision,
      note,
      actorScope,
    });
    if (!replayed) {
      await this.auditService.logAwait({
        tenantId,
        userId: deciderId,
        action: 'UPDATE',
        resourceType: 'PaymentReversal',
        resourceId: id,
        changes: { action: decision, previousStatus: 'requested' },
      });
    }
    return row;
  }
}
