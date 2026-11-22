/**
 * Feature 42 FR-001 / US-05.3: delivery of a single-use ceremony link through
 * the backend's one transactional-email operation (LB-17) — never a second
 * mail path and never Supabase's hosted mailer.
 *
 * The port carries no token back: the URL (with the token in its fragment) is
 * only handed to the email operation. A send that the operation did not accept
 * rejects, so the caller records DELIVERY_FAILED rather than a false success;
 * provider error text never crosses this boundary.
 *
 * ESE slice C: every purpose sends under the exact system context — its
 * purpose and the durable issuance id of the persisted link row — and never
 * ships its own trusted recipient, sender or arbitrary HTML. The link is held
 * in process for exactly this call (bff_ceremony_links keeps only the token
 * digest, so no later resolver can rebuild the URL) and released as soon as
 * the operation returned.
 */
import type { EmailService } from '../../communication/email/email.service';
import { SystemEmailLinkCustody } from '../../communication/email/system-email/system-email-link-custody.helper';
import type { SystemEmailPurpose } from '../../communication/email/system-email/system-email-issuance.types';
import { passwordRecoveryLinkMessage } from '../../communication/email/system-email/resolvers/password-recovery-link.resolver';
import { accountSetupLinkMessage } from '../../communication/email/system-email/resolvers/account-setup-link.resolver';
import type { CeremonyLinkMessage } from '../../communication/email/system-email/resolvers/ceremony-link-resolution.helper';

export type CeremonyLinkPurpose = 'RECOVERY' | 'SETUP';

/** One single-use ceremony link, as handed to the email operation. */
export interface CeremonyLinkMail {
  readonly to: string;
  readonly purpose: CeremonyLinkPurpose;
  readonly url: string;
  /** Durable `bff_ceremony_links` id of exactly this link. */
  readonly issuanceId: string;
}

export interface CeremonyLinkMailPort {
  sendLink(mail: CeremonyLinkMail): Promise<void>;
}

const DELIVERY_FAILED = 'Ceremony link delivery failed';

const SYSTEM_PURPOSE: Readonly<
  Record<CeremonyLinkPurpose, SystemEmailPurpose>
> = Object.freeze({
  RECOVERY: 'PASSWORD_RECOVERY_LINK',
  SETUP: 'ACCOUNT_SETUP_LINK',
});

/** One rendering per purpose, shared with that purpose's server resolver. */
const SYSTEM_MESSAGE: Readonly<
  Record<CeremonyLinkPurpose, (url: string) => CeremonyLinkMessage>
> = Object.freeze({
  RECOVERY: passwordRecoveryLinkMessage,
  SETUP: accountSetupLinkMessage,
});

export class EmailCeremonyLinkMailer implements CeremonyLinkMailPort {
  constructor(
    private readonly email: Pick<EmailService, 'sendEmail'>,
    private readonly custody: SystemEmailLinkCustody,
  ) {}

  async sendLink(mail: CeremonyLinkMail): Promise<void> {
    const purpose = SYSTEM_PURPOSE[mail.purpose];
    const message = SYSTEM_MESSAGE[mail.purpose](mail.url);
    this.custody.hold(mail.issuanceId, mail.url);
    try {
      const result = await this.email.sendEmail(
        {
          to: mail.to,
          subject: message.subject,
          html: message.html,
          text: message.text,
        },
        { kind: 'system', purpose, issuanceId: mail.issuanceId },
      );
      if (!result.success) throw new Error(DELIVERY_FAILED);
    } finally {
      this.custody.release(mail.issuanceId);
    }
  }
}
