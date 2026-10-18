import { Logger } from '@nestjs/common';
import type { TransactionalMailService } from '../transactional-mail/transactional-mail.service';
import type { BffCeremonyComponents } from './bff-ceremony.runtime';
import { ceremonyUnavailable } from './bff-ceremony-errors.helper';

const logger = new Logger('BffCeremonyRecovery');

/**
 * INV-SEC-030: issue a password-recovery link for a mailbox. The caller answers
 * identically (202) whatever happens here, so this resolves quietly for an
 * unknown, ambiguous, disabled or budget-exhausted account. The ONE outward
 * difference is a deployment fact, never an account fact: when no mail provider
 * is enabled the whole feature is unavailable and says so (503) before any
 * lookup.
 */
export async function issueRecoveryLink(
  components: BffCeremonyComponents,
  mail: TransactionalMailService,
  email: string,
  now: () => number,
): Promise<void> {
  if (!mail.enabled) throw ceremonyUnavailable();
  const { store, directory, config } = components;
  const account = await directory.findByEmail(email.trim().toLowerCase());
  if (account === null) return;
  const expiresAt = new Date(now() + config.recoveryLinkMs);
  const token = await store.issue({
    purpose: 'recovery',
    userId: account.id,
    email: account.email,
    expiresAt,
    windowSeconds: config.issueWindowSeconds,
    limit: config.issueLimit,
  });
  if (token === null) return; // Budget spent: same answer, no new link, no mail.
  const result = await mail.sendPasswordRecovery({
    to: account.email,
    token,
    expiresAt,
  });
  if (result !== 'SENT')
    logger.warn(`Recovery mail was not sent (${result.toLowerCase()})`);
}
