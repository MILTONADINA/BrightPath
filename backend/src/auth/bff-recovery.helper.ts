import { BadRequestException } from '@nestjs/common';
import type { BffSessionStore } from './bff-session.store';
import type { SupabaseStrategy } from './supabase.strategy';
import type { BffRecoveryExchange } from './bff-recovery-exchange.helper';
import {
  RECOVERY_REQUEST_BUDGET,
  type BffAttemptBudget,
} from './bff-attempt-budget.helper';

/** bcrypt, which the provider uses, reads at most 72 bytes of a password. */
const MAX_PASSWORD_BYTES = 72;

/**
 * Recovery ceremony orchestration (BP-IDENTITY-RECOVERY-001, FR-003).
 * Request never reveals whether the address has an account. Completion
 * consumes one emailed token, sets the password through the provider, then
 * revokes every BFF session of the verified subject. It issues no session:
 * the user signs in again with the new password.
 */
export class BffRecoveryLifecycle {
  constructor(
    private readonly store: Pick<BffSessionStore, 'revokeAll'>,
    private readonly provider: Pick<
      BffRecoveryExchange,
      'requestRecovery' | 'verifyRecovery' | 'updatePassword' | 'signOutGlobal'
    >,
    private readonly strategy: Pick<
      SupabaseStrategy,
      'validateProviderAccessToken'
    >,
    private readonly budget: BffAttemptBudget,
  ) {}

  async request(email: string): Promise<void> {
    // Identical answer for every outcome. A spent per-address budget sends no
    // mail; a failing budget store also sends nothing (fail closed).
    const within = await this.budget
      .allow(
        'recovery-request',
        email.trim().toLowerCase(),
        RECOVERY_REQUEST_BUDGET,
      )
      .catch(() => false);
    if (!within) return;
    await this.provider.requestRecovery(email).catch(() => undefined);
  }

  async complete(tokenHash: string, password: string): Promise<void> {
    if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES)
      throw new BadRequestException('Recovery could not be completed');
    const credentials = await this.provider.verifyRecovery(tokenHash);
    const principal = await this.strategy
      .validateProviderAccessToken(credentials.accessToken)
      .catch(() => {
        throw new BadRequestException('Recovery could not be completed');
      });
    await this.provider.updatePassword(credentials.accessToken, password);
    // Local revocation is the authority for BFF sessions and must succeed
    // before completion is reported; a failure here surfaces, never a success.
    await this.store.revokeAll(principal.userId);
    // Provider sign-out is best effort: the BFF revocation above already ends
    // every portal session, and the single-use token cannot be replayed.
    await this.provider
      .signOutGlobal(credentials.accessToken)
      .catch(() => undefined);
  }
}
