import {
  ForbiddenException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { TransactionalMailService } from '../transactional-mail/transactional-mail.service';
import type { BffCeremonyComponents } from './bff-ceremony.runtime';
import {
  assertPasswordPolicy,
  ceremonyUnavailable,
  currentPasswordInvalid,
  passwordIndeterminate,
  passwordRejected,
  verificationLocked,
} from './bff-ceremony-errors.helper';
import { settle } from './bff-ceremony-redeem.helper';
import { REAUTH_FRESHNESS_WINDOW_MS } from './recent-reauth.guard';

const logger = new Logger('BffCeremonyCredential');
type HttpRequest = Pick<Request, 'headers' | 'rawHeaders' | 'method'>;

/** The cookie session behind one ordinary authenticated request. */
export async function cookieSession(
  components: BffCeremonyComponents,
  request: HttpRequest,
) {
  const { policy, authenticator } = components.web;
  const handle = policy.sessionHandle(request);
  if (handle === null)
    throw new UnauthorizedException('Web session cookie required');
  // Ordinary intake already enforced Origin, Fetch Metadata and CSRF; the
  // service never trusts that it ran, so the contract is asserted again.
  policy.assertRequest(request, handle);
  const { principal, material } =
    await authenticator.authenticateWithMaterial(handle);
  return { handle, principal, material };
}
type CookieSession = Awaited<ReturnType<typeof cookieSession>>;

/**
 * Prove the signed-in user's current password through the provider password
 * grant for the session's OWN address (never a client-supplied one). The attempt
 * is counted before the provider is asked; the throwaway provider session the
 * grant creates is validated to belong to this user and then ended, and its
 * credentials are never adopted. A refusal is identity-opaque.
 */
export async function verifyCurrentPassword(
  components: BffCeremonyComponents,
  session: CookieSession,
  password: string,
): Promise<void> {
  const { store, config, web, strategy } = components;
  const { principal } = session;
  if (typeof principal.email !== 'string' || principal.email.length === 0)
    throw new ForbiddenException('Password verification is unavailable');
  const allowed = await store.beginVerification(
    principal.userId,
    config.verificationWindowSeconds,
    config.verificationLimit,
  );
  if (!allowed) throw verificationLocked();
  let accessToken: string | null = null;
  try {
    const credentials = await web.provider.password(principal.email, password);
    accessToken = credentials.accessToken;
    const proven = await strategy.validateProviderAccessToken(accessToken, {
      recordSession: false,
    });
    if (proven.userId !== principal.userId) throw currentPasswordInvalid();
  } catch (error) {
    if (error instanceof UnauthorizedException) throw currentPasswordInvalid();
    throw ceremonyUnavailable();
  } finally {
    if (accessToken !== null) await web.provider.signOut(accessToken);
  }
  await settle(() => store.verificationSucceeded(principal.userId));
}

/** Step-up: record a fresh re-authentication bound to THIS cookie session's provider session. */
export async function recordStepUp(
  components: BffCeremonyComponents,
  session: CookieSession,
  password: string,
  now: () => number,
): Promise<{ reauthenticatedAt: string; validForSeconds: number }> {
  const { principal } = session;
  const sessionId =
    typeof principal.sessionId === 'string' ? principal.sessionId : null;
  if (!principal.tenant_id)
    throw new ForbiddenException('Re-authentication needs a school account');
  if (sessionId === null) throw ceremonyUnavailable();
  await verifyCurrentPassword(components, session, password);
  const at = new Date(now());
  await components.effects.recordReauthentication(
    { tenantId: principal.tenant_id, userId: principal.userId, sessionId },
    at,
  );
  return {
    reauthenticatedAt: at.toISOString(),
    validForSeconds: REAUTH_FRESHNESS_WINDOW_MS / 1000,
  };
}

/** One retry for a storage step whose failure would leave an old credential alive. */
async function twice(
  step: () => Promise<unknown>,
  what: string,
): Promise<void> {
  try {
    await step();
  } catch {
    try {
      await step();
    } catch {
      logger.error(`${what} could not be completed after a password change`);
      throw ceremonyUnavailable();
    }
  }
}

/**
 * Change the signed-in user's password. Deterministic for the BFF-held provider
 * session (INV-SEC-030): the current password is verified, the provider changes
 * it, every portal session ends (the epoch bump also kills this very session and
 * any login that began before the change), a fresh password exchange mints the
 * replacement session under the new epoch, and only THEN every other tracked
 * native session ends, keeping the replacement. A provider that revokes its own
 * sessions on a password change therefore cannot strand the caller, one that
 * does not cannot leave an old credential alive, and no per-user cutoff can
 * reject the replacement's own token (the cutoff compares whole-second `iat`).
 */
export async function changeSessionPassword(
  components: BffCeremonyComponents,
  mail: Pick<TransactionalMailService, 'sendPasswordChanged'>,
  session: CookieSession,
  input: { currentPassword: string; newPassword: string },
) {
  assertPasswordPolicy(input.newPassword);
  if (input.newPassword === input.currentPassword) throw passwordRejected();
  await verifyCurrentPassword(components, session, input.currentPassword);
  const { admin, effects, web } = components;
  const { principal } = session;
  const { email } = principal; // present: verified by verifyCurrentPassword
  const outcome = await admin.setPassword(
    principal.userId,
    input.newPassword,
    false,
  );
  if (outcome === 'rejected') throw passwordRejected();
  if (outcome === 'unavailable') throw passwordIndeterminate();

  await settle(() => effects.clearForcedPasswordChange(principal.userId));
  await twice(
    () => effects.revokePortalSessions(principal.userId),
    'Portal sessions',
  );
  let replacement = null;
  try {
    replacement = await web.lifecycle.passwordLogin(email, input.newPassword);
  } catch {
    logger.warn('Replacement session was not issued after a password change');
  }
  await twice(
    () =>
      effects.terminateOtherNativeSessions(
        principal.userId,
        replacement?.principal.sessionId ?? null,
      ),
    'Native sessions',
  );
  await settle(() => mail.sendPasswordChanged({ to: email }));
  return replacement;
}
