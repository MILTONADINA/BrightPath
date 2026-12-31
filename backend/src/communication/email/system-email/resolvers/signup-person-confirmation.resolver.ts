import type { SignupStore } from '../../../../auth/self-signup/signup.store';
import { assertSignupPractice } from '../../../../auth/self-signup/signup-practice.helper';
import type { SystemEmailCodeCustody } from '../system-email-code-custody.helper';
import type {
  SystemEmailContext,
  SystemEmailResolution,
  SystemEmailResolver,
} from '../system-email-boundary.types';
import {
  SIGNUP_PERSON_TEMPLATE_VERSION,
  signupPersonMessage,
} from './signup-person-confirmation.template';

/** Installed ONLY in an isolated practice registry, never the release registry. */
export class SignupPersonConfirmationResolver implements SystemEmailResolver {
  constructor(
    private readonly store: Pick<SignupStore, 'delivery'>,
    private readonly custody: Pick<SystemEmailCodeCustody, 'take'>,
    private readonly origin: string,
    private readonly environment: () => Readonly<
      Record<string, string | undefined>
    >,
  ) {
    const url = new URL(origin);
    if (url.protocol !== 'https:' || url.origin !== origin)
      throw new Error('SELF_SIGNUP_ORIGIN_INVALID');
  }

  async resolve(
    context: SystemEmailContext,
  ): Promise<SystemEmailResolution | null> {
    assertSignupPractice(this.environment());
    if (context.purpose !== 'SIGNUP_VERIFICATION_CODE') return null;
    const code = this.custody.take(context.issuanceId);
    if (!code) return null;
    const row = await this.store.delivery(context.issuanceId);
    if (
      !row ||
      row.challenge_id !== context.issuanceId ||
      row.state !== 'pending' ||
      !row.code_expires_at
    )
      return null;
    return {
      purpose: context.purpose,
      issuanceId: context.issuanceId,
      sourceId: context.issuanceId,
      generation: 0,
      expiresAt: row.code_expires_at,
      admitted: true,
      recipient: row.email,
      origin: this.origin,
      templateVersion: SIGNUP_PERSON_TEMPLATE_VERSION,
      ...signupPersonMessage(code, row.code_expires_at),
    };
  }
}
