/**
 * ONBOARDING_VERIFICATION_CODE (ESE catalogue row): the six-digit email code
 * that proves mailbox ownership for an authenticated onboarding account.
 *
 * Source: the durable `verification_codes` row named by the challenge id. The
 * row's identifier binds it to exactly one account UUID plus one mailbox, so
 * this resolver can never address a different subject than the one the caller
 * minted for. The code itself is held in process by the minting caller.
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
  ONBOARDING_VERIFICATION_CODE_TEMPLATE,
  onboardingVerificationCodeMailbox,
} from './onboarding-verification-code.template';

export const ONBOARDING_VERIFICATION_CODE_PURPOSE =
  'ONBOARDING_VERIFICATION_CODE';

/** Reloads the exact source on every call; null refuses the send. */
@Injectable()
export class OnboardingVerificationCodeResolver implements SystemEmailResolver {
  constructor(private readonly deps: VerificationCodeResolutionDeps) {}

  resolve(context: SystemEmailContext): Promise<SystemEmailResolution | null> {
    return resolveVerificationCodeEmail({
      purpose: ONBOARDING_VERIFICATION_CODE_PURPOSE,
      template: ONBOARDING_VERIFICATION_CODE_TEMPLATE,
      mailboxFromIdentifier: onboardingVerificationCodeMailbox,
      context,
      deps: this.deps,
    });
  }
}
