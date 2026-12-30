import type { EmailService } from '../../communication/email/email.service';
import type { SystemEmailCodeCustody } from '../../communication/email/system-email/system-email-code-custody.helper';
import { signupPersonMessage } from '../../communication/email/system-email/resolvers/signup-person-confirmation.template';
import type { SignupDeliverySource, SignupMail } from './signup.contract';

/** The existing system-email boundary owns reservation, CAS and exact-envelope checks. */
export class SignupSystemMail implements SignupMail {
  constructor(
    private readonly email: Pick<EmailService, 'sendEmail'>,
    private readonly custody: SystemEmailCodeCustody,
  ) {}

  async send(source: SignupDeliverySource, code: string): Promise<void> {
    try {
      this.custody.hold(source.challengeId, code);
      const result = await this.email.sendEmail(
        { to: source.email, ...signupPersonMessage(code, source.expiresAt) },
        {
          kind: 'system',
          purpose: 'SIGNUP_VERIFICATION_CODE',
          issuanceId: source.challengeId,
        },
      );
      if (!result.success) throw new Error('SELF_SIGNUP_DELIVERY_UNAVAILABLE');
    } finally {
      this.custody.release(source.challengeId);
    }
  }
}
