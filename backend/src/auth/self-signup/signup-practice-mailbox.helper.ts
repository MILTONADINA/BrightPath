import type {
  SystemEmailEnvelope,
  SystemEmailProvider,
} from '../../communication/email/system-email/system-email-boundary.types';
import { assertSignupPractice } from './signup-practice.helper';

/** Memory-only local receiver. No SMTP, fetch, file output, log or network dependency. */
export class SignupPracticeMailbox implements SystemEmailProvider {
  private readonly messages = new Map<string, SystemEmailEnvelope>();
  constructor(
    private readonly environment: () => Readonly<
      Record<string, string | undefined>
    >,
  ) {
    assertSignupPractice(environment());
  }

  initiate(
    envelope: SystemEmailEnvelope,
    effectId: string,
  ): Promise<{ reference: string }> {
    assertSignupPractice(this.environment());
    if (!envelope.to.endsWith('.test') || this.messages.size >= 64)
      return Promise.reject(new Error('SELF_SIGNUP_PRACTICE_RECIPIENT_DENIED'));
    if (!this.messages.has(effectId))
      this.messages.set(effectId, Object.freeze({ ...envelope }));
    return Promise.resolve({ reference: effectId });
  }

  /** The harness consumes locally, out of band. Never expose this via HTTP. */
  take(recipient: string): SystemEmailEnvelope | null {
    assertSignupPractice(this.environment());
    for (const [id, message] of this.messages) {
      if (message.to === recipient) {
        this.messages.delete(id);
        return message;
      }
    }
    return null;
  }
}
