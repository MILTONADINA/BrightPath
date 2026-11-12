import {
  ConflictException,
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import * as nodemailer from 'nodemailer';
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

/**
 * Receipt email delivery via nodemailer. SMTP config comes from env
 * (SMTP_HOST/PORT/USER/PASS, MAIL_FROM); built and ready — returns
 * {sent:false} gracefully until an SMTP provider is configured.
 */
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
    if (!t) throw new ForbiddenException('No tenant context');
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

    const port = Number(process.env.SMTP_PORT ?? 587); // justified: SMTP network port, never money.
    const amountMinor = minorUnitsFromMoney(pay.amount);
    if (amountMinor === null) {
      throw new ConflictException('Payment contains malformed stored money');
    }
    const amount = fixedMoneyFromMinorUnits(amountMinor);
    // FR-009: refuse before contacting the mail provider; never assume a unit.
    const currency = requireExplicitCurrency(pay.currency, 'payment');
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
    await transporter.sendMail({
      from:
        process.env.MAIL_FROM ??
        process.env.EMAIL_FROM ??
        'no-reply@brightpath.africa',
      to: recipientEmail,
      subject: `Payment Receipt ${pay.receipt_number}`,
      text: `Receipt: ${pay.receipt_number}\nAmount: ${currency} ${amount}\nMethod: ${pay.payment_method}\nStatus: ${pay.status}`,
    });
    return { sent: true };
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
    if (!t) throw new ForbiddenException('No tenant context');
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

    const host = process.env.SMTP_HOST;
    if (!host) return { sent: false, message: 'Email provider not configured' };

    const port = Number(process.env.SMTP_PORT ?? 587); // justified: SMTP network port, never money.
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
    const content = renderSubscriptionInvoiceEmail(inv);
    await transporter.sendMail({
      from:
        process.env.MAIL_FROM ??
        process.env.EMAIL_FROM ??
        'no-reply@brightpath.africa',
      to: recipientEmail,
      subject: content.subject,
      text: content.text,
    });
    return { sent: true };
  }
}
