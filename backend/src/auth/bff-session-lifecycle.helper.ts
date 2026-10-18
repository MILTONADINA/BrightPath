import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { PendingMigrationException } from '../common/pending-schema.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import type { SupabaseStrategy } from './supabase.strategy';
import type { BffProviderExchange } from './bff-provider-exchange.helper';
import type { BffSessionStore, BffRefreshClaim } from './bff-session.store';
import type { BffSessionAuthenticator } from './bff-session-authenticator';

export interface BffLifetimePolicy {
  idleMs: number;
  absoluteMs: number;
  loginAttemptMs: number;
  refreshAttemptMs: number;
}
const denied = () => new UnauthorizedException('Authentication failed');

/** Private orchestration; callers must apply the separate HTTP ceremony policy. */
export class BffSessionLifecycle {
  readonly #policy: Readonly<BffLifetimePolicy>;

  constructor(
    private readonly db: Pick<PrismaService, '$queryRaw'>,
    private readonly store: Pick<
      BffSessionStore,
      | 'beginLogin'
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
  ) {
    if (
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
      throw new ServiceUnavailableException('Authentication is unavailable');
    }
  }

  /**
   * INV-SEC-028: the provider's own confirmation instant for the browser
   * projection, so the portal's verification gate never evaluates a missing
   * value as "unconfirmed". Read at login, refresh and the principal read only,
   * never by ordinary cookie intake. Anything but a valid instant is null.
   */
  async emailConfirmedAt(userId: string): Promise<Date | null> {
    let rows: Array<{ email_confirmed_at: unknown }>;
    try {
      rows = await this.db.$queryRaw<Array<{ email_confirmed_at: unknown }>>(
        Prisma.sql`SELECT email_confirmed_at FROM auth.users
          WHERE id = ${userId}::uuid AND deleted_at IS NULL LIMIT 2`,
      );
    } catch {
      throw new ServiceUnavailableException('Authentication is unavailable');
    }
    if (!Array.isArray(rows) || rows.length !== 1) throw denied();
    const value = rows[0].email_confirmed_at;
    return value instanceof Date && Number.isFinite(value.getTime())
      ? value
      : null;
  }

  async passwordLogin(email: string, password: string) {
    try {
      return await this.completePasswordLogin(email, password);
    } catch (error) {
      // INV-SEC-020: canonical account diagnostics are private, not a public
      // primary-login result. Disabled/unknown/mismatched accounts look alike.
      if (error instanceof UnauthorizedException) throw denied();
      if (error instanceof PendingMigrationException) throw error;
      throw new ServiceUnavailableException('Authentication is unavailable');
    }
  }

  private async completePasswordLogin(email: string, password: string) {
    const userId = await this.loginIdentity(email);
    if (!userId) throw denied();
    const attempt = await this.store.beginLogin(
      userId,
      new Date(this.now() + this.#policy.loginAttemptMs),
    );
    const credentials = await this.provider.password(email, password);
    // The one device-session record for this sign-in (INV-SEC-027).
    const principal = await this.strategy.validateProviderAccessToken(
      credentials.accessToken,
      { recordSession: true },
    );
    if (principal.userId !== userId) throw denied();
    const now = this.now();
    const absoluteExpiresAt = new Date(now + this.#policy.absoluteMs);
    const idleExpiresAt = new Date(now + this.#policy.idleMs);
    const session = await this.store.create(
      attempt,
      {
        userId,
        tenantId: principal.tenant_id,
        scope: principal.tenant_id === null ? 'identity' : 'tenant',
      },
      credentials,
      idleExpiresAt,
      absoluteExpiresAt,
    );
    try {
      return {
        ...session,
        principal: await this.authenticator.authenticate(session.handle),
        emailConfirmedAt: await this.emailConfirmedAt(userId),
        idleExpiresAt,
        absoluteExpiresAt,
      };
    } catch (error) {
      // No cookie is issued on failure. A failed cleanup never permits success.
      await this.store.revoke(session.handle).catch(() => undefined);
      throw error;
    }
  }

  async refresh(handle: string) {
    // Reading private custody does not require the expired access JWT to pass.
    const active = await this.store.load(handle);
    const deadline = new Date(
      Math.min(
        this.now() + this.#policy.refreshAttemptMs,
        active.idleExpiresAt.getTime(),
        active.absoluteExpiresAt.getTime(),
      ),
    );
    const claim = await this.store.claimRefresh(handle, deadline);
    try {
      const credentials = await this.provider.refresh(
        claim.credentials.refreshToken,
      );
      // Refresh re-records the same provider session with its new expiry.
      const principal = await this.strategy.validateProviderAccessToken(
        credentials.accessToken,
        { recordSession: true },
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
        emailConfirmedAt: await this.emailConfirmedAt(claim.binding.userId),
        idleExpiresAt: idleExpiry,
        absoluteExpiresAt: claim.absoluteExpiresAt,
      };
    } catch (error) {
      await this.fenceFailedRefresh(claim);
      // Finalization may have COMMITTED before its acknowledgement was lost.
      // Old-generation failure then cannot fence ACTIVE custody. The historical
      // handle still revokes exactly this session, never any other session.
      await this.store.revoke(handle).catch(() => undefined);
      throw error;
    }
  }

  private async fenceFailedRefresh(claim: BffRefreshClaim): Promise<void> {
    // If the DB is unavailable, REFRESHING remains non-authenticating and cannot
    // be reclaimed. There is no provider retry or success claim after failure.
    await this.store.failRefresh(claim).catch(() => undefined);
  }

  async logout(handle: string): Promise<void> {
    // A matching historical handle may revoke, but can never load/refresh.
    await this.store.revoke(handle);
  }
}
