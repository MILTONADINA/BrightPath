/**
 * SIGNUP_VERIFICATION_CODE (ESE catalogue row): the pre-tenant six-digit email
 * code that proves mailbox ownership during signup.
 *
 * Source: the durable `verification_codes` row named by the challenge id. The
 * code itself is held in process by the caller that minted it; this resolver
 * only reloads the row, re-derives the mailbox and renders the reserved body.
 */
import { Injectable } from '@nestjs/common';
import type {
  SystemEmailContext,
  SystemEmailResolution,
  SystemEmailResolver,
} from '../system-email-boundary.types';
import {
  resolveVerificationCodeEmail,
  type VerificationCodeResolutionDeps,
} from './verification-code-resolution.helper';
import {
  SIGNUP_VERIFICATION_CODE_TEMPLATE,
  signupVerificationCodeMailbox,
} from './signup-verification-code.template';

export const SIGNUP_VERIFICATION_CODE_PURPOSE = 'SIGNUP_VERIFICATION_CODE';

/** Reloads the exact source on every call; null refuses the send. */
@Injectable()
export class SignupVerificationCodeResolver implements SystemEmailResolver {
  constructor(private readonly deps: VerificationCodeResolutionDeps) {}

  resolve(context: SystemEmailContext): Promise<SystemEmailResolution | null> {
    return resolveVerificationCodeEmail({
      purpose: SIGNUP_VERIFICATION_CODE_PURPOSE,
      template: SIGNUP_VERIFICATION_CODE_TEMPLATE,
      mailboxFromIdentifier: signupVerificationCodeMailbox,
      context,
      deps: this.deps,
    });
  }
}
