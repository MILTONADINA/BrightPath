import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireExplicitCurrency } from './currency-default';
import { renderSubscriptionInvoiceEmail } from './subscription-invoice-email.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { Prisma } from '@prisma/client';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';
import { financeForbidden } from './finance-refusal';

/**
 * Receipt and subscription-invoice email. Feature 56 FR-006: a live SMTP
 * send is an external effect and must reserve headroom and an audit fact
 * on the api-replay boundary before initiation. This service composes the
 * message and then refuses the send (EMAIL_EFFECT_DENIED). It does not
 * open a transport. SMTP_HOST still reports whether a provider is configured.
 */

/** FR-006: no direct provider send from finance. */
export const FINANCE_EMAIL_EFFECT_DENIED = 'EMAIL_EFFECT_DENIED';

@Injectable()
export class FinanceEmailService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async sendReceiptEmail(
    userId: string,
    paymentId: string,
    recipientEmail: string,
    actorScope?: ActorOrganizationScope,
  ): Promise<{ sent: boolean; message?: string }> {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    const pay = await readFinanceCohortSnapshot(
      this.prisma,
      {
        tenantId: t,
        context: 'Receipt email payment',
        actorScope,
        paymentFilter: Prisma.sql`AND integrity_base_payment.id = ${paymentId}::uuid`,
      },
      (tx) =>
        tx.payments.findFirst({
          where: {
            id: paymentId,
            tenant_id: t,
            deleted_at: null,
            ...paymentOrganizationWhere(actorScope, t),
          },
          select: {
            receipt_number: true,
            amount: true,
            // Without the unit the emailed receipt is a bare number: a KES 15,000
            // payment and a USD 15,000 payment read identically to the parent.
            currency: true,
            payment_method: true,
            status: true,
          },
        }),
    );
    if (!pay) throw new NotFoundException('Payment not found');

    const host = process.env.SMTP_HOST;
    if (!host) return { sent: false, message: 'Email provider not configured' };

    const amountMinor = minorUnitsFromMoney(pay.amount);
    if (amountMinor === null) {
      throw new ConflictException('Payment contains malformed stored money');
    }
    const amount = fixedMoneyFromMinorUnits(amountMinor);
    // FR-009: refuse before contacting the mail provider; never assume a unit.
    requireExplicitCurrency(pay.currency, 'payment');
    void amount;
    void recipientEmail;
    return { sent: false, message: FINANCE_EMAIL_EFFECT_DENIED };
  }

  /**
   * Re-deliver a subscription (platform-billing) invoice to the tenant's
   * billing contact. Tenant-scoped: the invoice must belong to the caller's
   * tenant. Recipient is the tenant's organization email. Degrades gracefully
   * ({ sent: false }) — and NEVER fabricates a success — when no SMTP provider
   * is configured or no billing email is on file, so the platform-admin UI
   * reflects reality instead of a no-op confirmation.
   */
  async resendSubscriptionInvoice(
    userId: string,
    invoiceId: string,
    targetTenantId?: string,
  ): Promise<{ sent: boolean; message?: string }> {
    const t = targetTenantId ?? (await this.tenant(userId));
    if (!t) throw financeForbidden('No tenant context');
    const inv = await this.prisma.subscription_invoices.findFirst({
      where: { id: invoiceId, tenant_id: t },
      select: {
        invoice_number: true,
        amount: true,
        tax_amount: true,
        total_amount: true,
        currency: true,
        billing_period_start: true,
        billing_period_end: true,
        due_date: true,
        status: true,
        line_items: true,
      },
    });
    if (!inv) throw new NotFoundException('Invoice not found');

    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: t, is_active: true },
      select: { email: true },
      orderBy: { created_at: 'asc' },
    });
    const recipientEmail = org?.email?.trim();
    if (!recipientEmail) {
      return { sent: false, message: 'No billing email on file for tenant' };
    }

    if (!process.env.SMTP_HOST) {
      return { sent: false, message: 'Email provider not configured' };
    }

    // Render before the refusal so a malformed invoice still fails closed.
    renderSubscriptionInvoiceEmail(inv);
    void recipientEmail;
    return { sent: false, message: FINANCE_EMAIL_EFFECT_DENIED };
  }
}

/** Receipt body. Currency is the payment's own unit, never a default. */
export function receiptEmailText(input: {
  receiptNumber: string | null;
  currency: string;
  amount: string;
  paymentMethod: string | null;
  status: string | null;
}): string {
  return `Receipt: ${input.receiptNumber}\nAmount: ${input.currency} ${input.amount}\nMethod: ${input.paymentMethod}\nStatus: ${input.status}`;
}
