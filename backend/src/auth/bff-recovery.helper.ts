import {
  BadRequestException,
  Logger,
} from '@nestjs/common';
import type { BffSessionStore } from './bff-session.store';
import type { SupabaseStrategy } from './supabase.strategy';
import type { BffRecoveryExchange } from './bff-recovery-exchange.helper';
import {
  RECOVERY_REQUEST_BUDGET,
  type BffAttemptBudget,
} from './bff-attempt-budget.helper';
import { Audited, recordCeremony } from './bff-ceremony-audit.helper';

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
  private readonly logger = new Logger(BffRecoveryLifecycle.name);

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
    if (!within) {
      recordCeremony('recovery.request', 'limited');
      return;
    }
    await this.provider.requestRecovery(email).catch(() => undefined);
    recordCeremony('recovery.request', 'accepted');
  }

  @Audited('recovery.complete')
  async complete(tokenHash: string, password: string): Promise<void> {
    if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES)
      throw new BadRequestException('Recovery could not be completed');
    const credentials = await this.provider.verifyRecovery(tokenHash);
    const principal = await this.strategy
      .validateProviderAccessToken(credentials.accessToken)
      .catch(() => {
        throw new BadRequestException('Recovery could not be completed');
      });
    // Local revocation comes first: if it fails, the password is untouched and
    // no reset is reported. Once the password is set, every BFF session is
    // already ended, so no failure window leaves sessions alive.
    await this.store.revokeAll(principal.userId);
    await this.provider.updatePassword(credentials.accessToken, password);
    await this.endProviderSessions(credentials.accessToken);
  }

  /**
   * Ends the provider sessions of the reset account. One retry, then a logged
   * failure: the password is already changed and the token spent, so the
   * outcome cannot be re-driven, but the gap must not be silent.
   */
  private async endProviderSessions(accessToken: string): Promise<void> {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const ended = await this.provider.signOutGlobal(accessToken).then(
        () => true,
        () => false,
      );
      if (ended) return;
    }
    this.logger.error(
      'Provider sign-out after recovery failed; provider sessions may survive',
    );
  }
}
