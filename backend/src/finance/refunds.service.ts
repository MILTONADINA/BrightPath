import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateRefundDto } from './dto/create-refund.dto';
import { RefundsQueryService } from './refunds-query.service';
import { RefundsWorkflowService } from './refunds-workflow.service';
import { readStripeRefundedAmount } from './refund-payment-state.helper';
import { softDeleteRefund } from './refund-row-lock.helper';
import { Prisma } from '@prisma/client';

@Injectable()
export class RefundsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => AuditService))
    private readonly auditService: AuditService,
    private readonly query: RefundsQueryService,
    private readonly workflow: RefundsWorkflowService,
  ) {}

  findAll(
    tenantId: string,
    filters?: { status?: string; skip?: number; take?: number },
  ) {
    return this.query.findAll(tenantId, filters);
  }

  findOne(id: string, tenantId: string) {
    return this.query.findOne(id, tenantId);
  }

  /**
   * Create a refund request for an existing payment.
   */
  async create(tenantId: string, requestedBy: string, dto: CreateRefundDto) {
    return this.prisma.$transaction(async (tx) => {
      // Row-lock the payment for the duration of the tx so concurrent refund
      // creations for the SAME payment serialize. Without this the
      // sum-existing-refunds → guard → create sequence races under
      // Read-Committed and total refunds can exceed the payment (double-refund).
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM payments
        WHERE id = ${dto.payment_id}::uuid
          AND tenant_id = ${tenantId}::uuid
          AND deleted_at IS NULL
        FOR UPDATE`;
      if (!locked.length) throw new NotFoundException('Payment not found');

      const payment = await tx.payments.findFirst({
        where: { id: dto.payment_id, tenant_id: tenantId, deleted_at: null },
      });

      if (!payment) throw new NotFoundException('Payment not found');

      // Only a payment whose cash actually landed may be refunded. Stripe (and
      // other gateways) create status:'pending'/'failed' rows that still carry
      // amount + invoice_id; refunding one would let process() decrement
      // invoices.amount_paid — a balance funded by OTHER completed payments —
      // and disburse real cash never received. Mirror contributesToInvoice
      // (payment-recredit.ts) and the gateway ledger guard.
      if (payment.status !== 'completed' && payment.status !== 'paid') {
        throw new BadRequestException(
          `Cannot refund a payment with status '${payment.status}'; only completed/paid payments are refundable`,
        );
      }

      // Sum ALL non-rejected, non-deleted refunds for this payment DB-side.
      // A capped findMany + JS reduce undercounts totalRefunded once a payment
      // has >cap partial refunds, which would let dto.amount slip past the
      // guard and over-refund beyond the payment total (financial integrity).
      // aggregate has no row cap and runs inside the same FOR UPDATE tx, so the
      // sum → guard → create sequence stays serialized against concurrent refunds.
      const refundedAgg = await tx.refunds.aggregate({
        _sum: { amount: true },
        where: {
          payment_id: dto.payment_id,
          tenant_id: tenantId,
          status: { notIn: ['rejected'] },
          deleted_at: null,
        },
      });

      const totalRefunded = new Prisma.Decimal(refundedAgg._sum.amount ?? 0);
      const paymentAmount = new Prisma.Decimal(payment.amount ?? 0);
      // Stripe's webhook records its cumulative portion separately from manual
      // refund rows. Include both or a later manual request can exceed the
      // original capture after an earlier Stripe partial refund.
      const stripeRefunded = new Prisma.Decimal(
        readStripeRefundedAmount(payment.metadata),
      );
      const remaining = paymentAmount
        .minus(totalRefunded)
        .minus(stripeRefunded);

      if (new Prisma.Decimal(dto.amount).greaterThan(remaining)) {
        throw new BadRequestException(
          `Refund amount (${dto.amount}) exceeds remaining refundable amount (${remaining.toFixed(2)}). ` +
            `Payment: ${paymentAmount.toFixed(2)}, already refunded: ${totalRefunded.plus(stripeRefunded).toFixed(2)}`,
        );
      }

      // Idempotency backstop for a double-clicked/replayed submit: refunds has
      // no @@unique on (payment_id, amount) — legitimately-distinct partial
      // refunds can share an amount — so without this a double-submit creates a
      // 2nd non-terminal refund that each later disburses real cash. Mirror the
      // requisition dedup (finance-procurement.helpers findRecentDuplicateRequisition,
      // 45s window): short-circuit to a recent still-open (pending/approved)
      // refund for the SAME payment_id + SAME amount instead of a 2nd create.
      // The amount>remaining guard above still stands. This runs inside the same
      // FOR UPDATE tx so concurrent creates for one payment serialize.
      const dup = await tx.refunds.findFirst({
        where: {
          tenant_id: tenantId,
          payment_id: dto.payment_id,
          amount: dto.amount,
          status: { in: ['pending', 'approved'] },
          deleted_at: null,
          created_at: { gte: new Date(Date.now() - 45_000) },
        },
      });
      if (dup) return dup;

      return tx.refunds.create({
        data: {
          tenant_id: tenantId,
          payment_id: dto.payment_id,
          student_id: payment.student_id,
          amount: dto.amount,
          currency: payment.currency ?? 'KES',
          reason: dto.reason,
          refund_method: dto.refund_method ?? payment.payment_method,
          status: 'pending',
          requested_by: requestedBy,
        },
      });
    });
  }

  /**
   * Approve a pending refund.
   */
  approve(id: string, tenantId: string, approverId: string) {
    return this.workflow.approve(id, tenantId, approverId);
  }

  /**
   * Reject a pending refund.
   */
  reject(id: string, tenantId: string, approverId: string, reason?: string) {
    return this.workflow.reject(id, tenantId, approverId, reason);
  }

  /**
   * Process an approved refund.
   */
  process(id: string, tenantId: string, processedBy: string) {
    return this.workflow.process(id, tenantId, processedBy);
  }

  /**
   * Soft-delete a refund.
   */
  async softDelete(id: string, tenantId: string, deletedBy: string) {
    const updated = await softDeleteRefund(this.prisma, id, tenantId);

    this.auditService.log({
      tenantId,
      userId: deletedBy,
      action: 'DELETE',
      resourceType: 'Refund',
      resourceId: id,
      changes: { action: 'soft_delete' },
    });
    return updated;
  }
}
