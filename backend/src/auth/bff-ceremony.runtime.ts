import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { SecurityService } from '../security/security.service';
import { recordReauth } from './auth-identity.helpers';
import { revokeAllUserSessions } from './session-tracking.helper';
import {
  BffCeremonyStore,
  type CeremonyChallengeStore,
} from './bff-ceremony.store';
import {
  loadBffCeremonyConfig,
  type BffCeremonyConfig,
} from './bff-ceremony-config.helper';
import type {
  CeremonyIdentityAdmin,
  CeremonyIdentityDirectory,
} from './bff-ceremony-identity.helper';
import type {
  BffWebSessionComponents,
  BffWebSessionRuntime,
} from './bff-web-session.runtime';
import type { SupabaseStrategy } from './supabase.strategy';

/** Effects a completed credential change has on the rest of the account. */
export interface CeremonyAccountEffects {
  /** Ends every authority the portal and native clients hold for one user (link redemption). */
  revokeAllSessions(userId: string): Promise<void>;
  /**
   * Ends every portal session of the user and bumps the principal epoch, so a
   * login that began before the credential changed can never complete. The
   * epoch also kills the session that asked; a replacement is minted after.
   */
  revokePortalSessions(userId: string): Promise<void>;
  /**
   * Ends every tracked native device session except `keepSessionId` (the
   * replacement session). A null keep ends all of them and writes the per-user
   * cutoff; the cutoff is NOT used while a fresh session was just minted, because
   * it rejects any token issued in the same second as the cutoff.
   */
  terminateOtherNativeSessions(
    userId: string,
    keepSessionId: string | null,
  ): Promise<void>;
  /** The user now chose the password: the temporary-credential flag no longer applies. */
  clearForcedPasswordChange(userId: string): Promise<void>;
  /** Stamp a fresh re-authentication on one provider session; 0 means an equal or newer proof exists. */
  recordReauthentication(
    scope: { tenantId: string; userId: string; sessionId: string },
    at: Date,
  ): Promise<number>;
}

export interface BffCeremonyComponents {
  config: BffCeremonyConfig;
  /** The reviewed session components: policy, lifecycle, authenticator, provider, key store. */
  web: BffWebSessionComponents;
  store: CeremonyChallengeStore;
  directory: CeremonyIdentityDirectory;
  admin: CeremonyIdentityAdmin;
  effects: CeremonyAccountEffects;
  /** Canonical provider-token validation, used to prove a password belongs to the session's user. */
  strategy: Pick<SupabaseStrategy, 'validateProviderAccessToken'>;
}

export interface BffCeremonyDependencies {
  directory: CeremonyIdentityDirectory;
  admin: CeremonyIdentityAdmin;
  db: PrismaService;
  security: Pick<SecurityService, 'executeTerminateAllOtherSessionsByToken'>;
  strategy: Pick<SupabaseStrategy, 'validateProviderAccessToken'>;
}

/**
 * Ends every native device session and writes the per-user cutoff. The cutoff
 * rejects a token whose whole-second `iat` is at or before it, so it is
 * stamped at the START of the current second (less a millisecond): everything
 * issued before this second is revoked, while a sign-in in the very same second
 * (which carries this second's `iat`) is never locked out by its own cutoff.
 */
function revokeEveryNativeSession(
  db: PrismaService,
  userId: string,
  nowMs = Date.now(),
): Promise<unknown> {
  return revokeAllUserSessions(db, userId, {
    now: new Date(Math.floor(nowMs / 1000) * 1000 - 1),
  });
}

/**
 * Joins the identity-ceremony components under one server-owned configuration
 * (INV-SEC-030). Without the exact enable flag the runtime is disabled and every
 * ceremony route answers 503. The ceremonies need the BFF session runtime
 * (they share its origin policy, key versions and provider exchange), so an
 * enabled ceremony configuration over a disabled session runtime is a
 * misconfiguration and refuses to start rather than running half-enabled.
 */
export class BffCeremonyRuntime {
  private static readonly logger = new Logger(BffCeremonyRuntime.name);

  private constructor(readonly components: BffCeremonyComponents | null) {}

  static disabled(): BffCeremonyRuntime {
    return new BffCeremonyRuntime(null);
  }

  static fromConfig(
    config: BffCeremonyConfig,
    web: BffWebSessionComponents,
    deps: BffCeremonyDependencies,
  ): BffCeremonyRuntime {
    return new BffCeremonyRuntime({
      config,
      web,
      store: new BffCeremonyStore(
        deps.db,
        web.crypto,
        web.portalOrigin,
        config.claimAttempts,
      ),
      directory: deps.directory,
      admin: deps.admin,
      strategy: deps.strategy,
      effects: {
        async revokeAllSessions(userId: string): Promise<void> {
          await web.store.revokeAll(userId);
          await revokeEveryNativeSession(deps.db, userId);
        },
        revokePortalSessions: (userId: string) => web.store.revokeAll(userId),
        async terminateOtherNativeSessions(
          userId: string,
          keepSessionId: string | null,
        ): Promise<void> {
          if (keepSessionId === null)
            await revokeEveryNativeSession(deps.db, userId);
          else
            await deps.security.executeTerminateAllOtherSessionsByToken(
              userId,
              keepSessionId,
            );
        },
        async clearForcedPasswordChange(userId: string): Promise<void> {
          await deps.db.profiles.updateMany({
            where: { id: userId },
            data: { must_change_password: false },
          });
        },
        recordReauthentication: (scope, at) =>
          recordReauth(
            deps.db,
            scope.tenantId,
            scope.userId,
            scope.sessionId,
            at,
          ),
      },
    });
  }

  static fromEnvironment(
    env: Readonly<Record<string, string | undefined>>,
    session: BffWebSessionRuntime,
    deps: BffCeremonyDependencies,
  ): BffCeremonyRuntime {
    const config = loadBffCeremonyConfig(env);
    if (config === null) {
      BffCeremonyRuntime.logger.log('BFF identity ceremonies are disabled');
      return BffCeremonyRuntime.disabled();
    }
    if (session.components === null)
      throw new Error(
        'Invalid BFF ceremony configuration: BFF_WEB_SESSION_ENABLED',
      );
    return BffCeremonyRuntime.fromConfig(config, session.components, deps);
  }
}
