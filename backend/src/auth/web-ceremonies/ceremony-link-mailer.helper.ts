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
 * ESE slice C: a wired purpose sends under the exact system context — its
 * purpose and the durable issuance id of the persisted link row — and never
 * ships its own trusted recipient, sender or arbitrary HTML. The link is held
 * in process for exactly this call (bff_ceremony_links keeps only the token
 * digest, so no later resolver can rebuild the URL) and released as soon as
 * the operation returned.
 */
import type {
  EmailOptions,
  EmailService,
} from '../../communication/email/email.service';
import { SystemEmailLinkCustody } from '../../communication/email/system-email/system-email-link-custody.helper';
import type { SystemEmailPurpose } from '../../communication/email/system-email/system-email-issuance.types';
import { passwordRecoveryLinkMessage } from '../../communication/email/system-email/resolvers/password-recovery-link.resolver';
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

/** Purposes whose purpose-specific server resolver is installed in slice C. */
const SYSTEM_PURPOSE: Readonly<
  Partial<Record<CeremonyLinkPurpose, SystemEmailPurpose>>
> = Object.freeze({ RECOVERY: 'PASSWORD_RECOVERY_LINK' });

const SYSTEM_MESSAGE: Readonly<
  Partial<Record<CeremonyLinkPurpose, (url: string) => CeremonyLinkMessage>>
> = Object.freeze({ RECOVERY: passwordRecoveryLinkMessage });

/** Purposes still delivered through the legacy unscoped operation. */
const LEGACY_SUBJECT: Readonly<Record<CeremonyLinkPurpose, string>> =
  Object.freeze({
    RECOVERY: 'Reset your BrightPath password',
    SETUP: 'Set your BrightPath password',
  });

const LEGACY_LEAD: Readonly<Record<CeremonyLinkPurpose, string>> =
  Object.freeze({
    RECOVERY: 'Use this single-use link to reset your BrightPath password:',
    SETUP:
      'Use this single-use link to set the password for your BrightPath account:',
  });

const LEGACY_FOOTER =
  'The link works once and expires soon. If you did not ask for it, ignore this message.';

function legacyMessage(mail: CeremonyLinkMail): CeremonyLinkMessage {
  return {
    subject: LEGACY_SUBJECT[mail.purpose],
    text: [LEGACY_LEAD[mail.purpose], mail.url, '', LEGACY_FOOTER].join('\n'),
    html: '',
  };
}

export class EmailCeremonyLinkMailer implements CeremonyLinkMailPort {
  constructor(
    private readonly email: Pick<EmailService, 'sendEmail'>,
    private readonly custody: SystemEmailLinkCustody,
  ) {}

  async sendLink(mail: CeremonyLinkMail): Promise<void> {
    const purpose = SYSTEM_PURPOSE[mail.purpose];
    const render = SYSTEM_MESSAGE[mail.purpose];
    if (!purpose || !render) return this.sendLegacy(mail);
    const message = render(mail.url);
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

  private async sendLegacy(mail: CeremonyLinkMail): Promise<void> {
    const message = legacyMessage(mail);
    const options: EmailOptions = {
      to: mail.to,
      subject: message.subject,
      text: message.text,
    };
    const result = await this.email.sendEmail(options);
    if (!result.success) throw new Error(DELIVERY_FAILED);
  }
}
