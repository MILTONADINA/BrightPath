import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { TransactionalMailService } from '../transactional-mail/transactional-mail.service';
import { BffCeremonyRuntime } from './bff-ceremony.runtime';
import { BFF_CLOCK } from './bff-web-session.service';

/**
 * UNDELIVERABLE: this deployment cannot deliver a setup link (ceremonies or the
 * mail provider are disabled): nothing was issued. IN_DOUBT: a link was issued
 * or could not be, and delivery is not confirmed. SENT: the provider accepted it.
 */
export type AccountSetupDelivery = 'SENT' | 'IN_DOUBT' | 'UNDELIVERABLE';

export interface AccountSetupInput {
  userId: string;
  email: string;
  role?: string | null;
  recipientName?: string | null;
}

/**
 * INV-SEC-030/031: the account-setup half of provisioning. Provisioning creates
 * the provider identity WITHOUT any provider mail (no `inviteUserByEmail`), then
 * asks this service to issue a single-use setup challenge and deliver its link
 * through the one transactional-mail operation. A newer issuance supersedes the
 * previous link, so a queued re-dispatch after a lost response is safe: only the
 * newest link works. While no link can be delivered it issues nothing, so a
 * reconciliation loop never mints links nobody receives.
 */
@Injectable()
export class AccountSetupService {
  private readonly logger = new Logger(AccountSetupService.name);
  private readonly now: () => number;

  constructor(
    private readonly ceremonies: BffCeremonyRuntime,
    private readonly mail: TransactionalMailService,
    @Optional() @Inject(BFF_CLOCK) now?: () => number,
  ) {
    this.now = now ?? Date.now;
  }

  /** True only when a setup link could actually reach its recipient. */
  get deliverable(): boolean {
    return this.ceremonies.components !== null && this.mail.enabled;
  }

  async issueAndSend(input: AccountSetupInput): Promise<AccountSetupDelivery> {
    const components = this.ceremonies.components;
    if (components === null || !this.mail.enabled) return 'UNDELIVERABLE';
    try {
      const expiresAt = new Date(this.now() + components.config.setupLinkMs);
      const token = await components.store.issue({
        purpose: 'account_setup',
        userId: input.userId,
        email: input.email,
        expiresAt,
        windowSeconds: components.config.issueWindowSeconds,
        limit: components.config.issueLimit,
      });
      if (token === null) return 'IN_DOUBT';
      const result = await this.mail.sendAccountSetup({
        to: input.email,
        token,
        expiresAt,
        role: input.role,
        recipientName: input.recipientName,
      });
      if (result === 'DISABLED') return 'UNDELIVERABLE';
      return result === 'SENT' ? 'SENT' : 'IN_DOUBT';
    } catch {
      // Storage or mail trouble is an unconfirmed delivery, never a thrown
      // provisioning failure: the saga records it and the queue retries.
      this.logger.warn('Account setup delivery could not be confirmed');
      return 'IN_DOUBT';
    }
  }
}
