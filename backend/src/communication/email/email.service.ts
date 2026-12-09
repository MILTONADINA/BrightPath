import { Injectable, Logger } from '@nestjs/common';
import { EmailSenderService } from './email-sender.service';
import { EmailTemplatesService } from './email-templates.service';
import type { EmailDeliveryContext } from './email-boundary-context';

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
  /** BPB-API-REPLAY: the reserved effect, when sent through the boundary. */
  effectId?: string;
  /** Boundary state; provider acceptance is INDETERMINATE until reconciled. */
  effectState?: 'RESERVED' | 'INDETERMINATE' | 'FAILED';
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly senderService: EmailSenderService,
    private readonly templatesService: EmailTemplatesService,
  ) {}

  sendEmail(
    options: EmailOptions,
    effect?: EmailDeliveryContext,
  ): Promise<EmailResult> {
    return this.senderService.sendEmail(options, effect);
  }

  /** Per-recipient sends; every message meets the effect-boundary rule. */
  sendBulkEmail(
    recipients: Array<{ email: string; name?: string }>,
    subject: string,
    html: string,
    tenantId?: string,
  ): Promise<{ sent: number; failed: number }> {
    return this.senderService.sendBulkEmail(
      recipients,
      subject,
      html,
      tenantId,
    );
  }

  /**
   * Send a template email. Renders via templates service then sends via
   * this.sendEmail(), through the effect boundary when an effect is given.
   */
  async sendTemplateEmail(
    to: string | string[],
    template: string,
    context: Record<string, unknown>,
    subject: string,
    tenantId?: string,
    effect?: EmailDeliveryContext,
  ): Promise<EmailResult> {
    const html = this.templatesService.renderTemplate(template, context);
    const result = await this.sendEmail({ to, subject, html }, effect);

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
