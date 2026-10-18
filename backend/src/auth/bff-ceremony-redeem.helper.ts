import { Logger } from '@nestjs/common';
import type { TransactionalMailService } from '../transactional-mail/transactional-mail.service';
import type { BffCeremonyComponents } from './bff-ceremony.runtime';
import {
  assertPasswordPolicy,
  ceremonyUnavailable,
  linkInvalid,
  passwordIndeterminate,
  passwordRejected,
} from './bff-ceremony-errors.helper';
import type { BffCeremonyPurpose } from './bff-session-crypto.helper';

const logger = new Logger('BffCeremonyRedeem');

/** Run a settling step whose failure must never mask the primary outcome. */
export async function settle(step: () => Promise<unknown>): Promise<void> {
  try {
    await step();
  } catch {
    // The primary outcome is already decided; the durable challenge fences it.
  }
}

/**
 * INV-SEC-030: redeem a single-use recovery or account-setup challenge.
 *
 * Order matters and each step is safe to stop after:
 *  1. the local password policy runs BEFORE the claim, so a weak password never
 *     burns a link;
 *  2. the claim is the one compare-and-swap that makes the link single-use;
 *  3. the account is re-resolved and its CURRENT mailbox must still be the one
 *     the link was delivered to (an address change voids it);
 *  4. every portal and native session is ended BEFORE the credential changes,
 *     so a failure leaves the account safe (sessions gone, password unchanged);
 *  5. the provider call: a validation refusal proves nothing changed and gives
 *     the claim back (up to the attempt cap); any other failure is an unknown
 *     outcome and fails the challenge for good.
 * No session is issued: the user signs in with the password they just chose.
 */
export async function redeemCredentialChallenge(
  components: BffCeremonyComponents,
  mail: Pick<TransactionalMailService, 'sendPasswordChanged'>,
  purpose: BffCeremonyPurpose,
  token: string,
  password: string,
): Promise<void> {
  assertPasswordPolicy(password);
  const { store, directory, admin, effects, config } = components;
  const claim = await store.claim(purpose, token);
  if (claim === null) throw linkInvalid();

  let account;
  try {
    account = await directory.findById(claim.userId);
  } catch {
    await settle(() => store.release(claim, config.claimAttempts));
    throw ceremonyUnavailable();
  }
  if (account === null || !store.mailboxMatches(claim, account.email)) {
    await settle(() => store.fail(claim));
    throw linkInvalid();
  }

  try {
    await effects.revokeAllSessions(account.id);
  } catch {
    await settle(() => store.release(claim, config.claimAttempts));
    throw ceremonyUnavailable();
  }

  const outcome = await admin.setPassword(
    account.id,
    password,
    account.emailConfirmedAt === null,
  );
  if (outcome === 'rejected') {
    await settle(() => store.release(claim, config.claimAttempts));
    throw passwordRejected();
  }
  if (outcome === 'unavailable') {
    await settle(() => store.fail(claim));
    throw passwordIndeterminate();
  }

  // The password changed: nothing below may turn this into a failure.
  await settle(() => store.finish(claim));
  await settle(() => effects.clearForcedPasswordChange(account.id));
  await settle(async () => {
    const result = await mail.sendPasswordChanged({ to: account.email });
    if (result === 'FAILED')
      logger.warn('Password-changed notice was not confirmed');
  });
}
