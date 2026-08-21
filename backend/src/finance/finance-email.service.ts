import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_CURRENCY,
  PLATFORM_DEFAULT_CURRENCY,
} from './currency-default';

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
  ): Promise<{ sent: boolean; message?: string }> {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const pay = await this.prisma.payments.findFirst({
      where: { id: paymentId, tenant_id: t, deleted_at: null },
      select: {
        receipt_number: true,
        amount: true,
        // Without the unit the emailed receipt is a bare number: a KES 15,000
        // payment and a USD 15,000 payment read identically to the parent.
        currency: true,
        payment_method: true,
        status: true,
      },
    });
    if (!pay) throw new NotFoundException('Payment not found');

    const host = process.env.SMTP_HOST;
    if (!host) return { sent: false, message: 'Email provider not configured' };

    const port = Number(process.env.SMTP_PORT ?? 587);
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
      text: `Receipt: ${pay.receipt_number}\nAmount: ${pay.currency ?? DEFAULT_CURRENCY} ${Number(pay.amount).toFixed(2)}\nMethod: ${pay.payment_method}\nStatus: ${pay.status}`,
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
  ): Promise<{ sent: boolean; message?: string }> {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const inv = await this.prisma.subscription_invoices.findFirst({
      where: { id: invoiceId, tenant_id: t },
      select: {
        invoice_number: true,
        total_amount: true,
        currency: true,
        due_date: true,
        status: true,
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

    const port = Number(process.env.SMTP_PORT ?? 587);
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
      subject: `Subscription Invoice ${inv.invoice_number}`,
      text: `Invoice: ${inv.invoice_number}\nAmount: ${inv.currency ?? PLATFORM_DEFAULT_CURRENCY} ${Number(inv.total_amount).toFixed(2)}\nDue: ${inv.due_date.toISOString().slice(0, 10)}\nStatus: ${inv.status ?? 'pending'}`,
    });
    return { sent: true };
  }
}
