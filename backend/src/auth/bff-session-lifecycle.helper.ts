import {
  HttpException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { PendingMigrationException } from '../common/pending-schema.helper';
import {
  isLoggedPreprincipalRefusal,
  preprincipalUnavailable,
} from '../common/guards/preprincipal-unavailable.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import type { SupabaseStrategy } from './supabase.strategy';
import type { BffProviderExchange } from './bff-provider-exchange.helper';
import type { BffSessionStore, BffRefreshClaim } from './bff-session.store';
import type { BffSessionAuthenticator } from './bff-session-authenticator';
import { probeDependencies } from './bff-account-probe.helper';
import { BffRefreshReuseException } from './bff-refresh-family.helper';
import {
  padToLoginFloor,
  resolveLoginTiming,
  type BffLoginTiming,
  type ResolvedBffLoginTiming,
} from './bff-login-timing.helper';

export interface BffLifetimePolicy {
  idleMs: number;
  absoluteMs: number;
  loginAttemptMs: number;
  refreshAttemptMs: number;
}
const denied = () => new UnauthorizedException('Authentication failed');

/**
 * ADR-007 AC-006: an unavailability reaches the caller only as the one
 * registered refusal. A refusal already issued passes; a pending session
 * schema (its message names a migration) is made the registered one.
 */
function registered(error: unknown): unknown {
  if (isLoggedPreprincipalRefusal(error)) return error;
  if (error instanceof PendingMigrationException)
    return preprincipalUnavailable('session_schema_pending');
  return error;
}

/**
 * A failure that is not an HTTP exception is neither a refusal nor a typed
 * unavailability: it becomes the registered 503 with its own cause token, as
 * sign-in does, so a caller cannot tell an internal fault (500) from an
 * unavailability. Every HTTP exception passes unchanged (a 401 refusal stays
 * a 401; `registered` then handles the rest).
 */
function classified(
  error: unknown,
  cause: 'refresh_unclassified_failure' | 'logout_unclassified_failure',
): unknown {
  return error instanceof HttpException
    ? error
    : preprincipalUnavailable(cause);
}

/** Private orchestration; callers must apply the separate HTTP ceremony policy. */
export class BffSessionLifecycle {
  readonly #policy: Readonly<BffLifetimePolicy>;
  readonly #timing: ResolvedBffLoginTiming;

  constructor(
    private readonly db: Pick<PrismaService, '$queryRaw'>,
    private readonly store: Pick<
      BffSessionStore,
      | 'beginLogin'
      | 'probeAvailable'
      | 'create'
      | 'load'
      | 'claimRefresh'
      | 'finishRefresh'
      | 'failRefresh'
      | 'revoke'
    >,
    private readonly provider: Pick<
      BffProviderExchange,
      'password' | 'refresh'
    >,
    private readonly strategy: Pick<
      SupabaseStrategy,
      'validateProviderAccessToken'
    >,
    private readonly authenticator: Pick<
      BffSessionAuthenticator,
      'authenticate'
    >,
    policy: BffLifetimePolicy,
    private readonly now: () => number = Date.now,
    timing?: BffLoginTiming,
  ) {
    const resolvedTiming = resolveLoginTiming(timing);
    if (
      !resolvedTiming ||
      !policy ||
      [
        policy.idleMs,
        policy.absoluteMs,
        policy.loginAttemptMs,
        policy.refreshAttemptMs,
      ].some(
        (value) =>
          !Number.isSafeInteger(value) || value < 1 || value > 2147483647000,
      ) ||
      policy.idleMs > policy.absoluteMs ||
      policy.loginAttemptMs > policy.absoluteMs ||
      policy.refreshAttemptMs > policy.idleMs
    )
      throw new Error('Invalid BFF lifetime policy');
    this.#policy = Object.freeze({ ...policy });
    this.#timing = resolvedTiming;
  }

  private async loginIdentity(email: string): Promise<string | null> {
    try {
      // Prisma's insensitive equals compiles to ILIKE: '_' and '%' in real
      // addresses become wildcards. Literal lower-case equality is required.
      const users = await this.db.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT id FROM auth.users WHERE lower(email) = lower(${email}::text)
          AND deleted_at IS NULL AND is_anonymous = false AND is_sso_user = false
        LIMIT 2`);
      return users.length === 1 ? users[0].id : null;
    } catch {
      throw preprincipalUnavailable('identity_lookup_unavailable');
    }
  }

  async passwordLogin(email: string, password: string) {
    // INV-SEC-082: the clock starts before the identity lookup, so an unknown
    // address (one SELECT) cannot refuse faster than a registered one
    // (attempt write + provider password verification).
    const startedAt = this.#timing.monotonicNow();
    try {
      return await this.completePasswordLogin(email, password);
    } catch (error) {
      await padToLoginFloor(this.#timing, startedAt);
      // INV-SEC-020: canonical account diagnostics are private, not a public
      // primary-login result. Disabled/unknown/mismatched accounts look alike.
      if (error instanceof UnauthorizedException) throw denied();
      // This catch has always answered 503 for every other failure; it still
      // does, and now only as the registered refusal.
      const refusal = registered(error);
      throw isLoggedPreprincipalRefusal(refusal)
        ? refusal
        : preprincipalUnavailable('sign_in_unclassified_failure');
    }
  }

  private async completePasswordLogin(email: string, password: string) {
    const userId = await this.loginIdentity(email);
    if (!userId) {
      // Unknown or ambiguous: the same dependency calls as a known address,
      // so an outage answers the registered 503 for all three alike.
      await probeDependencies(this.store, this.provider, email);
      throw denied();
    }
    const attempt = await this.store.beginLogin(
      userId,
      new Date(this.now() + this.#policy.loginAttemptMs),
    );
    const credentials = await this.provider.password(email, password);
    const principal = await this.strategy.validateProviderAccessToken(
      credentials.accessToken,
    );
    if (principal.userId !== userId) throw denied();
    const now = this.now();
    const absoluteExpiresAt = new Date(now + this.#policy.absoluteMs);
    const session = await this.store.create(
      attempt,
      {
        userId,
        tenantId: principal.tenant_id,
        scope: principal.tenant_id === null ? 'identity' : 'tenant',
      },
      credentials,
      new Date(now + this.#policy.idleMs),
      absoluteExpiresAt,
    );
    try {
      return {
        ...session,
        principal: await this.authenticator.authenticate(session.handle),
        absoluteExpiresAt,
      };
    } catch (error) {
      // No cookie is issued on failure. A failed cleanup never permits success.
      await this.store.revoke(session.handle).catch(() => undefined);
      throw error;
    }
  }

  /** `onEnded` runs once a refusal after the claim has ended the session. */
  async refresh(handle: string, onEnded?: () => void) {
    try {
      return await this.rotate(handle, onEnded);
    } catch (error) {
      throw registered(classified(error, 'refresh_unclassified_failure'));
    }
  }

  private async rotate(handle: string, onEnded?: () => void) {
    // Reading private custody does not require the expired access JWT to pass.
    const active = await this.store.load(handle);
    const deadline = new Date(
      Math.min(
        this.now() + this.#policy.refreshAttemptMs,
        active.idleExpiresAt.getTime(),
        active.absoluteExpiresAt.getTime(),
      ),
    );
    let claim: BffRefreshClaim;
    try {
      claim = await this.store.claimRefresh(handle, deadline);
    } catch (error) {
      // Reuse already revoked this family. A losing concurrent claim did not:
      // do not clear the winning response's cookie or revoke its successor.
      if (error instanceof BffRefreshReuseException) onEnded?.();
      throw error;
    }
    try {
      const credentials = await this.provider.refresh(
        claim.credentials.refreshToken,
        claim.binding.userId,
      );
      const principal = await this.strategy.validateProviderAccessToken(
        credentials.accessToken,
      );
      if (
        principal.userId !== claim.binding.userId ||
        principal.tenant_id !== claim.binding.tenantId
      )
        throw denied();
      const idleExpiry = new Date(
        Math.min(
          this.now() + this.#policy.idleMs,
          claim.absoluteExpiresAt.getTime(),
        ),
      );
      const session = await this.store.finishRefresh(
        claim,
        credentials,
        idleExpiry,
      );
      return {
        ...session,
        principal: await this.authenticator.authenticate(session.handle),
        absoluteExpiresAt: claim.absoluteExpiresAt,
      };
    } catch (error) {
      const failure = classified(error, 'refresh_unclassified_failure');
      await this.fenceFailedRefresh(claim);
      // Finalization may have COMMITTED before its acknowledgement was lost.
      // Old-generation failure then cannot fence ACTIVE custody. The historical
      // handle still revokes exactly this session, never any other session.
      await this.store.revoke(handle).catch(() => undefined);
      // ADR-007 §7: a refusal here (a gone tenant link included) ends the
      // session, so the caller also clears the browser cookie.
      // An unavailability carries no Set-Cookie, like every other 503 (AC-006).
      if (!(failure instanceof ServiceUnavailableException)) onEnded?.();
      throw failure;
    }
  }

  private async fenceFailedRefresh(claim: BffRefreshClaim): Promise<void> {
    // If the DB is unavailable, REFRESHING remains non-authenticating and cannot
    // be reclaimed. There is no provider retry or success claim after failure.
    await this.store.failRefresh(claim).catch(() => undefined);
  }

  async logout(handle: string): Promise<void> {
    // A matching historical handle may revoke, but can never load/refresh.
    await this.store.revoke(handle).catch((error: unknown) => {
      throw registered(classified(error, 'logout_unclassified_failure'));
    });
  }
}
