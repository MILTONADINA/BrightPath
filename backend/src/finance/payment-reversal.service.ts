import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { decidePaymentReversal } from './payment-reversal-decision.helper';
import { listPendingPaymentReversals } from './payment-reversal-pending.helper';
import { requestPaymentReversal } from './payment-reversal-request.helper';

/** BP-PAYMENT-REVERSAL-001: governed reversal of one manual payment (LB-06-F04). */
@Injectable()
export class PaymentReversalService {
  constructor(private readonly prisma: PrismaService) {}

  async request(
    tenantId: string,
    paymentId: string,
    requestedBy: string,
    idempotencyKey: string,
    reason: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const { row } = await requestPaymentReversal(this.prisma, {
      tenantId,
      paymentId,
      reason,
      idempotencyKey,
      requestedBy,
      actorScope,
    });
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

  async listPending(
    tenantId: string,
    approverId: string,
    query: { limit: number; offset: number },
    actorScope?: ActorOrganizationScope,
  ) {
    return listPendingPaymentReversals(this.prisma, {
      tenantId,
      actorUserId: approverId,
      actorScope,
      limit: query.limit,
      offset: query.offset,
    });
  }

  private async decide(
    tenantId: string,
    id: string,
    deciderId: string,
    decision: 'applied' | 'rejected',
    note: string | null,
    actorScope?: ActorOrganizationScope,
  ) {
    const { row } = await decidePaymentReversal(this.prisma, {
      tenantId,
      id,
      deciderId,
      decision,
      note,
      actorScope,
    });
    return row;
  }
}
