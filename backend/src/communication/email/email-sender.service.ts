import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Resend } from 'resend';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailOptions, EmailResult } from './email.service';
import { runEmailSendWithRetry } from './email-retry.util';
import { isExplicitDevelopmentOrTest } from '../../common/runtime-environment';

@Injectable()
export class EmailSenderService {
  readonly logger = new Logger(EmailSenderService.name);
  resend: Resend | null = null;
  readonly defaultFrom: string;

  constructor(private readonly prisma: PrismaService) {
    this.defaultFrom =
      process.env.MAIL_FROM ||
      process.env.EMAIL_FROM ||
      'BrightPath <noreply@brightpath.app>';
    this.initializeResend();
  }

  private initializeResend() {
    const apiKey = process.env.RESEND_API_KEY;
    if (apiKey) {
      this.resend = new Resend(apiKey);
      this.logger.log('Resend email client initialized');
    } else {
      this.logger.warn(
        'RESEND_API_KEY not configured. Email sending will be simulated.',
      );
    }
  }

  async sendEmail(options: EmailOptions): Promise<EmailResult> {
    const { to } = options;
    const recipients = Array.isArray(to) ? to : [to];

    try {
      if (this.resend) {
        return await this.sendViaResendWithRetry(options, recipients);
      } else if (isExplicitDevelopmentOrTest()) {
        // Dev-only simulation: requires an explicit development/test NODE_ENV.
        const mockId = `mock-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        this.logger.log(
          `[SIMULATED] (dev) Email accepted for ${recipients.length} recipient(s)`,
        );
        return { success: true, messageId: mockId };
      } else {
        // FAIL-CLOSED: a missing RESEND_API_KEY in production means nothing was
        // sent. Report non-delivery so callers (OTP, invitations, broadcast
        // counters) never record a fabricated delivery.
        this.logger.error(
          'RESEND_API_KEY not configured — refusing to simulate email delivery in production',
        );
        return { success: false, error: 'EMAIL_NOT_CONFIGURED' };
      }
    } catch {
      this.logger.error('Email send failed');
      // envelope: intentional 200 — see note above (per-message outcome).
      return { success: false, error: 'EMAIL_DELIVERY_FAILED' };
    }
  }

  /**
   * Resend send whose retries are decided by the feature 81 FR-001 operation
   * retry catalogue through classifyRetry: only a send that provably never
   * reached the provider is retried (same idempotency key); a timeout is
   * reported INDETERMINATE and never re-sent; provider error answers and
   * permanent failures return on the first attempt.
   *
   * envelope: a failed EmailResult is intentional per-message provider data
   * (consumed by bulk loops / notification dispatch), not an HTTP error.
   */
  private sendViaResendWithRetry(
    options: EmailOptions,
    recipients: string[],
  ): Promise<EmailResult> {
    const payload = this.buildResendPayload(options, recipients);
    const idempotencyKey = `brightpath-email-${randomUUID()}`;
    return runEmailSendWithRetry(
      () => this.resend!.emails.send(payload, { idempotencyKey }),
      this.logger,
    );
  }

  private buildResendPayload(options: EmailOptions, recipients: string[]) {
    const { subject, html, text, from, replyTo, cc, bcc, attachments } =
      options;
    return {
      from: from || this.defaultFrom,
      to: recipients,
      subject,
      html: html || undefined,
      text: text || this.stripHtml(html || ''),
      replyTo: replyTo || undefined,
      cc: cc ? (Array.isArray(cc) ? cc : [cc]) : undefined,
      bcc: bcc ? (Array.isArray(bcc) ? bcc : [bcc]) : undefined,
      attachments: attachments?.map((a) => ({
        filename: a.filename,
        content: a.content
          ? Buffer.isBuffer(a.content)
            ? a.content
            : Buffer.from(a.content)
          : undefined,
        path: a.path,
        contentType: a.contentType,
      })),
    };
  }

  async sendBulkEmail(
    recipients: Array<{ email: string; name?: string }>,
    subject: string,
    html: string,
    tenantId?: string,
  ): Promise<{ sent: number; failed: number }> {
    let sent = 0;
    let failed = 0;

    if (this.resend && recipients.length > 0) {
      try {
        const { data, error } = await this.resend.batch.send(
          recipients.map((r) => ({
            from: this.defaultFrom,
            to: [r.email],
            subject,
            html,
          })),
        );

        if (error) {
          this.logger.error('Resend batch send failed');
          failed = recipients.length;
        } else {
          sent = data?.data?.length || recipients.length;
          failed = recipients.length - sent;
        }
      } catch {
        this.logger.error('Bulk email send failed');
        failed = recipients.length;
      }
    } else {
      for (const recipient of recipients) {
        const result = await this.sendEmail({
          to: recipient.email,
          subject,
          html,
        });
        if (result.success) {
          sent++;
        } else {
          failed++;
        }
      }
    }

    if (tenantId) {
      await this.logEmail(tenantId, subject, recipients.length, sent, failed);
    }

    return { sent, failed };
  }

  async logEmail(
    tenantId: string,
    subject: string,
    recipientCount: number,
    sentCount: number,
    failedCount: number,
  ): Promise<void> {
    try {
      await this.prisma.broadcast_logs.create({
        data: {
          tenant_id: tenantId,
          broadcast_type: 'email',
          subject,
          content: `Email notification`,
          recipient_count: recipientCount,
          sent_count: sentCount,
          delivered_count: sentCount,
          failed_count: failedCount,
          // System-initiated log (no interactive sender). initiated_by is a
          // nullable FK to users; a synthetic all-zero UUID has no matching
          // row and makes the insert throw, so persist null instead.
          initiated_by: null,
          sent_at: new Date(),
          channels: ['email'],
        },
      });
    } catch {
      this.logger.warn('Failed to log email to database');
    }
  }

  stripHtml(html: string): string {
    return html.replace(/<[^>]*>/g, '').trim();
  }
}
