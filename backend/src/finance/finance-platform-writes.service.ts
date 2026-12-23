import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateFeeProfileDto,
  CreateTenantInvoiceDto,
  RecordSubscriptionPaymentDto,
} from './dto/finance-writes.dto';
import {
  findDuplicateSubscriptionPayment,
  findSubscriptionPaymentByReference,
} from './subscription-payment-idempotency.helper';
import { assertPlatformAdminCaller } from './credit-note-apply.helper';
import {
  applySubscriptionCoverage,
  assertPayableSubscriptionInvoiceStatus,
  assertSubscriptionPaymentWithinBalance,
  lockSubscriptionInvoice,
} from './subscription-invoice-lock.helper';
import { createTenantSubscriptionInvoice } from './subscription-invoice-create.helper';
import { assertSubscriptionPaymentMethod } from './subscription-payment-method.helper';
import { requireExplicitCurrency } from './currency-default';
import { logSubscriptionPlanDeletion } from './finance-platform-audit.helper';
import { completedSubscriptionPaymentReplay } from './subscription-payment-replay.helper';
import { financeForbidden } from './finance-refusal';

/** Tenant-scoped fee profiles plus platform-authorized subscription writes. */
@Injectable()
export class FinancePlatformWritesService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async createFeeProfile(userId: string, dto: CreateFeeProfileDto) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    return this.prisma.fee_profiles.create({
      data: {
        tenant_id: t,
        name: dto.name,
        description: dto.description ?? null,
        fee_structures: [
          {
            amount: dto.amount,
            is_mandatory: dto.is_mandatory ?? true,
            school_id: dto.school_id ?? null,
          },
        ],
      },
    });
  }

  /** Platform admin: delete a global subscription plan (audited). */
  async deleteSubscriptionPlan(
    userId: string,
    tenantId: string | undefined,
    id: string,
  ) {
    // Snapshot the plan before deleting so the audit trail records what was lost.
    const plan = await this.prisma.subscription_plans.findUnique({
      where: { id },
    });
    if (!plan) throw new NotFoundException('Plan not found');
    // INV-SEC-010: the delete and its audit row commit together; an audit
    // failure rolls the delete back rather than reporting an unrecorded success.
    await this.prisma.$transaction(async (tx) => {
      await tx.subscription_plans.deleteMany({ where: { id } });
      await logSubscriptionPlanDeletion(tx, tenantId, userId, id, plan.name);
    });
    return { success: true };
  }

  /** Platform admin: generate a subscription invoice for a tenant. */
  async createTenantInvoice(
    tenantId: string,
    dto: CreateTenantInvoiceDto,
    stamp: number,
  ) {
    return createTenantSubscriptionInvoice(this.prisma, tenantId, dto, stamp);
  }

  /**
   * Record a payment against a tenant's platform-subscription invoice —
   * platform-side ONLY. These invoices are the PLATFORM billing the tenant, so
   * the billed tenant's own ADMIN/FINANCE must never settle them (a fabricated
   * 'payment' would zero their own bill); the shared route @Roles admits tenant
   * roles, so the platform_admin gate is enforced here. Balance/status stays
   * server-side: completed payments covering total_amount → 'paid' (paid_at
   * stamped, client never sets status).
   */
  async recordSubscriptionPayment(
    userId: string,
    invoiceId: string,
    dto: RecordSubscriptionPaymentDto,
  ) {
    await assertPlatformAdminCaller(this.prisma, userId);
    // Cross-tenant by design: the billed tenant comes from the invoice row.
    const inv = await this.prisma.subscription_invoices.findFirst({
      where: { id: invoiceId },
      select: { tenant_id: true, currency: true },
    });
    if (!inv) throw new NotFoundException('Subscription invoice not found');
    const t = inv.tenant_id;
    try {
      return await this.settleSubscriptionPayment(t, invoiceId, dto);
    } catch (e) {
      // Two concurrent submits can both miss the pre-insert dedup read; the
      // partial unique index P2002s the loser — return the winner's row.
      if ((e as { code?: string })?.code === 'P2002') {
        const existing = await findSubscriptionPaymentByReference(
          this.prisma,
          t,
          invoiceId,
          dto.transactionId,
        );
        if (existing) {
          return completedSubscriptionPaymentReplay(
            existing,
            dto,
            requireExplicitCurrency(inv.currency, 'subscription invoice'),
          );
        }
      }
      throw e;
    }
  }

  private async settleSubscriptionPayment(
    t: string,
    invoiceId: string,
    dto: RecordSubscriptionPaymentDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize settlements before reading or recomputing invoice coverage.
      await lockSubscriptionInvoice(tx, invoiceId, t);
      const inv = await tx.subscription_invoices.findFirst({
        where: { id: invoiceId, tenant_id: t },
        select: { id: true, total_amount: true, currency: true, status: true },
      });
      if (!inv) throw new NotFoundException('Subscription invoice not found');
      const now = new Date();
      // FR-009: refuse an invoice with no recorded unit; never assume USD.
      const invoiceCurrency = requireExplicitCurrency(
        inv.currency,
        'subscription invoice',
      );
      const method = assertSubscriptionPaymentMethod(dto, invoiceCurrency);
      // Idempotency backstop (see subscription-payment-idempotency.helper): a
      // double-click / retry must NOT insert a 2nd 'completed' row that the
      // coverage aggregate below double-counts into a phantom overpayment.
      const dup = await findDuplicateSubscriptionPayment(tx, {
        tenantId: t,
        invoiceId,
        dto,
        now,
      });
      if (dup)
        return completedSubscriptionPaymentReplay(dup, dto, invoiceCurrency);
      assertPayableSubscriptionInvoiceStatus(inv.status);
      const currency = await assertSubscriptionPaymentWithinBalance(tx, {
        tenantId: t,
        invoiceId,
        total: inv.total_amount,
        amount: dto.amount,
        currency: inv.currency,
      });
      const payment = await tx.subscription_payments.create({
        data: {
          tenant_id: t,
          invoice_id: invoiceId,
          amount: dto.amount,
          currency,
          payment_method: method,
          payment_reference: dto.transactionId,
          status: 'completed',
          processed_at: now,
        },
        select: { id: true },
      });
      await applySubscriptionCoverage(tx, {
        tenantId: t,
        invoiceId,
        total: inv.total_amount,
        currency,
        now,
      });
      return { paymentId: payment.id };
    });
  }
}
