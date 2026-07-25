import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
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

/**
 * Fee-profile creation (tenant-scoped) + platform-admin subscription writes
 * (delete a plan, generate a tenant invoice). Tenant from the JWT for the
 * tenant-scoped op; platform ops are role-gated at the controller.
 */
@Injectable()
export class FinancePlatformWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async createFeeProfile(userId: string, dto: CreateFeeProfileDto) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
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
  async deleteSubscriptionPlan(userId: string, planId: string) {
    // Snapshot the plan before deleting so the audit trail records what was lost.
    const plan = await this.prisma.subscription_plans.findUnique({
      where: { id: planId },
    });
    if (!plan) throw new NotFoundException('Plan not found');
    await this.prisma.subscription_plans.deleteMany({ where: { id: planId } });
    this.audit.log({
      tenantId: (plan as { tenant_id?: string }).tenant_id ?? '',
      userId,
      action: 'DELETE',
      resourceType: 'SubscriptionPlan',
      resourceId: planId,
      changes: { name: (plan as { name?: string }).name },
    });
    return { success: true };
  }

  /** Platform admin: generate a subscription invoice for a tenant. */
  async createTenantInvoice(
    tenantId: string,
    dto: CreateTenantInvoiceDto,
    stamp: number,
  ) {
    // `SUB-${stamp}` collided when two invoices were minted in the same
    // millisecond (Date.now()); append a UUID-derived segment so concurrent
    // platform-admin invoices never share a number.
    const suffix = randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
    const inv = await this.prisma.subscription_invoices.create({
      data: {
        tenant_id: tenantId,
        invoice_number: `SUB-${stamp.toString(36).toUpperCase()}-${suffix}`,
        amount: dto.amount,
        total_amount: dto.amount,
        billing_period_start: new Date(stamp),
        billing_period_end: new Date(dto.due_date),
        due_date: new Date(dto.due_date),
        status: 'pending',
        line_items: [{ description: dto.description, amount: dto.amount }],
      },
      select: { id: true },
    });
    return { invoiceId: inv.id };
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
      select: { tenant_id: true },
    });
    if (!inv) throw new NotFoundException('Subscription invoice not found');
    const t = inv.tenant_id;
    try {
      return await this.settleSubscriptionPayment(t, invoiceId, dto);
    } catch (e) {
      // Two concurrent submits can both miss the pre-insert dedup read; the
      // partial unique index P2002s the loser — return the winner's row.
      if ((e as { code?: string })?.code === 'P2002' && dto.transactionId) {
        const existing = await findSubscriptionPaymentByReference(
          this.prisma,
          t,
          invoiceId,
          dto.transactionId,
        );
        if (existing) return { paymentId: existing.id };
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
      const inv = await tx.subscription_invoices.findFirst({
        where: { id: invoiceId, tenant_id: t },
        select: { id: true, total_amount: true },
      });
      if (!inv) throw new NotFoundException('Subscription invoice not found');
      const now = new Date();
      // Idempotency backstop (see subscription-payment-idempotency.helper): a
      // double-click / retry must NOT insert a 2nd 'completed' row that the
      // coverage aggregate below double-counts into a phantom overpayment.
      const dup = await findDuplicateSubscriptionPayment(tx, {
        tenantId: t,
        invoiceId,
        dto,
        now,
      });
      if (dup) return { paymentId: dup.id };
      const payment = await tx.subscription_payments.create({
        data: {
          tenant_id: t,
          invoice_id: invoiceId,
          amount: dto.amount,
          payment_method: dto.method,
          payment_reference: dto.transactionId ?? null,
          status: 'completed',
          processed_at: now,
        },
        select: { id: true },
      });
      // Recompute coverage from ALL completed payments (not just this one) so a
      // sequence of partials correctly settles the invoice exactly when covered.
      const agg = await tx.subscription_payments.aggregate({
        where: { tenant_id: t, invoice_id: invoiceId, status: 'completed' },
        _sum: { amount: true },
      });
      const paid = Number(agg._sum.amount ?? 0);
      const total = Number(inv.total_amount ?? 0);
      const settled = paid + 1e-9 >= total;
      await tx.subscription_invoices.updateMany({
        where: { id: invoiceId, tenant_id: t },
        data: {
          status: settled ? 'paid' : 'partial',
          paid_at: settled ? now : null,
          updated_at: now,
        },
      });
      return { paymentId: payment.id };
    });
  }
}
