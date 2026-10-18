import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreatePaymentEventDto,
  ListBankTransfersQueryDto,
  VerifyBankTransferDto,
} from './dto/bank-transfer.dto';
import { completeReceipt } from '../finance/receipt-completion.helper';
import { listBankTransferReviews } from './bank-transfer-review-projection.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from '../finance/finance-organization-scope.helper';

/**
 * Bank-transfer review + payment-event audit log. Payer submissions and the
 * review queue share the canonical payments row. tenant_id + reviewer always
 * come from the JWT.
 */
@Injectable()
export class BillingBankTransfersService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(
    userId: string,
    trustedTenantId?: string,
  ): Promise<string> {
    // Controllers pass the tenant from the verified JWT. The profile lookup is
    // retained only for direct/internal callers; a mutable profile row must
    // never replace the request's signed tenant context.
    if (trustedTenantId !== undefined) {
      if (!trustedTenantId) {
        throw new ForbiddenException('User not associated with a tenant');
      }
      return trustedTenantId;
    }
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!u?.tenant_id) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return u.tenant_id;
  }

  /**
   * List payer-submitted bank-transfer payments for this tenant. Destination
   * account evidence is resolved only from the server-written metadata id.
   */
  async list(
    userId: string,
    query: ListBankTransfersQueryDto,
    trustedTenantId?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const tenantId = await this.tenant(userId, trustedTenantId);
    return listBankTransferReviews(this.prisma, tenantId, query, actorScope);
  }

  /** Atomically settle/reject one pending payment and append its audit event. */
  async review(
    userId: string,
    requestId: string,
    action: 'verify' | 'reject',
    dto: VerifyBankTransferDto,
    trustedTenantId?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const tenantId = await this.tenant(userId, trustedTenantId);
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payments.findFirst({
        where: {
          id: requestId,
          tenant_id: tenantId,
          ...paymentOrganizationWhere(actorScope, tenantId),
          payment_method: 'bank_transfer',
          deleted_at: null,
        },
        select: {
          id: true,
          invoice_id: true,
          amount: true,
          currency: true,
          payment_reference: true,
          status: true,
        },
      });
      if (!payment) throw new NotFoundException('Bank transfer not found');
      if (payment.status !== 'pending') {
        throw new ConflictException('Bank transfer has already been reviewed');
      }
      if (!payment.currency) {
        throw new ConflictException('Bank transfer currency is unavailable');
      }

      const status = action === 'verify' ? 'completed' : 'failed';
      if (action === 'verify') {
        const result = await completeReceipt(
          tx,
          tenantId,
          requestId,
          dto.notes ? { notes: dto.notes } : {},
          actorScope,
        );
        if (!result.changed) {
          throw new ConflictException('Bank transfer changed while reviewing');
        }
      } else {
        const claimed = await tx.payments.updateMany({
          where: {
            id: requestId,
            tenant_id: tenantId,
            ...paymentOrganizationWhere(actorScope, tenantId),
            payment_method: 'bank_transfer',
            deleted_at: null,
            status: 'pending',
          },
          data: {
            status,
            updated_at: new Date(),
          },
        });
        if (claimed.count === 0) {
          throw new ConflictException('Bank transfer changed while reviewing');
        }
      }

      // Both the payment transition and this read are in the same transaction.
      // The transition holds the payment row lock, so the audit event is built
      // from the committed current amount/currency/reference rather than the
      // unlocked preflight snapshot.
      const finalPayment = await tx.payments.findFirst({
        where: {
          id: requestId,
          tenant_id: tenantId,
          ...paymentOrganizationWhere(actorScope, tenantId),
          payment_method: 'bank_transfer',
          deleted_at: null,
          status,
        },
        select: {
          amount: true,
          currency: true,
          payment_reference: true,
        },
      });
      if (!finalPayment?.currency) {
        throw new ConflictException('Bank transfer changed while reviewing');
      }

      await tx.payment_events.create({
        data: {
          tenant_id: tenantId,
          payment_type: 'invoice',
          payment_method: 'bank_transfer',
          amount: finalPayment.amount,
          currency: finalPayment.currency,
          status,
          transaction_id: finalPayment.payment_reference,
          description: dto.notes ?? `Bank transfer ${status}`,
          created_by: userId,
        },
      });
      return { id: requestId, status };
    });
  }

  /** Append a payment-event audit row for the caller's tenant. */
  async logPaymentEvent(
    userId: string,
    dto: CreatePaymentEventDto,
    trustedTenantId?: string,
  ) {
    const tenantId = await this.tenant(userId, trustedTenantId);
    return this.prisma.payment_events.create({
      data: {
        tenant_id: tenantId,
        payment_type: dto.payment_type,
        payment_method: dto.payment_method,
        amount: new Prisma.Decimal(dto.amount),
        currency: dto.currency,
        status: dto.status,
        transaction_id: dto.transaction_id ?? null,
        description: dto.description ?? null,
        created_by: userId,
      },
    });
  }
}
