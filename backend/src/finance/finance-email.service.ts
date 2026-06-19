import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';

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
      text: `Receipt: ${pay.receipt_number}\nAmount: ${Number(pay.amount).toFixed(2)}\nMethod: ${pay.payment_method}\nStatus: ${pay.status}`,
    });
    return { sent: true };
  }
}
