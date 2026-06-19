import { Injectable, Logger } from '@nestjs/common';
import { EmailSenderService } from './email-sender.service';
import { EmailTemplatesService } from './email-templates.service';

export interface EmailOptions {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  template?: string;
  context?: Record<string, unknown>;
  from?: string;
  replyTo?: string;
  cc?: string | string[];
  bcc?: string | string[];
  attachments?: Array<{
    filename: string;
    content?: Buffer | string;
    path?: string;
    contentType?: string;
  }>;
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly senderService: EmailSenderService,
    private readonly templatesService: EmailTemplatesService,
  ) {}

  // Proxy resend client for spec backward compatibility
  get resend(): EmailSenderService['resend'] {
    return this.senderService.resend;
  }
  set resend(val: EmailSenderService['resend']) {
    this.senderService.resend = val;
  }

  sendEmail(options: EmailOptions): Promise<EmailResult> {
    return this.senderService.sendEmail(options);
  }

  /**
   * Send bulk emails. When Resend client is available, uses batch send.
   * Otherwise loops through this.sendEmail() so spies work in tests.
   */
  async sendBulkEmail(
    recipients: Array<{ email: string; name?: string }>,
    subject: string,
    html: string,
    tenantId?: string,
  ): Promise<{ sent: number; failed: number }> {
    if (this.senderService.resend && recipients.length > 0) {
      return this.senderService.sendBulkEmail(
        recipients,
        subject,
        html,
        tenantId,
      );
    }

    let sent = 0;
    let failed = 0;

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

    if (tenantId) {
      await this.senderService.logEmail(
        tenantId,
        subject,
        recipients.length,
        sent,
        failed,
      );
    }

    return { sent, failed };
  }

  /**
   * Send a template email. Renders via templates service then sends via this.sendEmail()
   * so spies on sendEmail work correctly in tests.
   */
  async sendTemplateEmail(
    to: string | string[],
    template: string,
    context: Record<string, unknown>,
    subject: string,
    tenantId?: string,
  ): Promise<EmailResult> {
    const html = this.templatesService.renderTemplate(template, context);
    const result = await this.sendEmail({ to, subject, html });

    if (tenantId) {
      const recipientCount = Array.isArray(to) ? to.length : 1;
      await this.senderService.logEmail(
        tenantId,
        subject,
        recipientCount,
        result.success ? recipientCount : 0,
        result.success ? 0 : recipientCount,
      );
    }

    return result;
  }
}
