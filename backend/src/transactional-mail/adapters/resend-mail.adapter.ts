import type { EmailService } from '../../communication/email/email.service';
import type {
  TransactionalMailMessage,
  TransactionalMailOutcome,
  TransactionalMailPort,
} from '../transactional-mail.port';

/**
 * The existing Resend integration behind the provider port. Selectable ONLY by
 * an explicit TRANSACTIONAL_MAIL_PROVIDER=resend with an explicit sender
 * address; it is never a default. The legacy sender's development simulation
 * (a fabricated `mock-` message id) is not delivery and is never reported as
 * SENT.
 */
export class ResendMailAdapter implements TransactionalMailPort {
  readonly provider = 'resend' as const;
  readonly enabled = true;

  constructor(
    private readonly email: Pick<EmailService, 'sendEmail'>,
    private readonly from: string,
  ) {}

  async send(
    message: TransactionalMailMessage,
  ): Promise<TransactionalMailOutcome> {
    try {
      const result = await this.email.sendEmail({
        from: this.from,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });
      if (result.success && result.messageId) {
        return result.messageId.startsWith('mock-')
          ? { status: 'DISABLED' }
          : { status: 'SENT', providerMessageId: result.messageId };
      }
      return result.error === 'EMAIL_NOT_CONFIGURED'
        ? { status: 'DISABLED' }
        : { status: 'FAILED' };
    } catch {
      return { status: 'FAILED' };
    }
  }
}
