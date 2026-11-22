/**
 * Feature 42 FR-001 / US-05.3: delivery of a single-use ceremony link through
 * the backend's single transactional-email operation (LB-17) — never a second
 * mail path and never Supabase's hosted mailer.
 *
 * The port carries no token back: the URL (with the token in its fragment) is
 * only handed to the email operation. A send that the operation did not accept
 * rejects, so the caller records DELIVERY_FAILED rather than a false success;
 * provider error text never crosses this boundary.
 */
import type { EmailService } from '../../communication/email/email.service';

export type CeremonyLinkPurpose = 'RECOVERY' | 'SETUP';

/** One single-use ceremony link, as handed to the email operation. */
export interface CeremonyLinkMail {
  readonly to: string;
  readonly purpose: CeremonyLinkPurpose;
  readonly url: string;
}

export interface CeremonyLinkMailPort {
  sendLink(mail: CeremonyLinkMail): Promise<void>;
}

const SUBJECT: Readonly<Record<CeremonyLinkPurpose, string>> = Object.freeze({
  RECOVERY: 'Reset your BrightPath password',
  SETUP: 'Set your BrightPath password',
});

const LEAD: Readonly<Record<CeremonyLinkPurpose, string>> = Object.freeze({
  RECOVERY: 'Use this single-use link to reset your BrightPath password:',
  SETUP:
    'Use this single-use link to set the password for your BrightPath account:',
});

export class EmailCeremonyLinkMailer implements CeremonyLinkMailPort {
  constructor(private readonly email: Pick<EmailService, 'sendEmail'>) {}

  async sendLink(mail: CeremonyLinkMail): Promise<void> {
    const result = await this.email.sendEmail({
      to: mail.to,
      subject: SUBJECT[mail.purpose],
      text: [
        LEAD[mail.purpose],
        mail.url,
        '',
        'The link works once and expires soon. If you did not ask for it, ignore this message.',
      ].join('\n'),
    });
    if (!result.success) throw new Error('Ceremony link delivery failed');
  }
}
