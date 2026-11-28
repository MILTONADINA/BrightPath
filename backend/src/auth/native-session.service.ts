import { createHash } from 'node:crypto';
import { issueNativeCapability } from './native-capability-helper';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  DisabledNativeProviderSessionRevoker,
  NativeOnlineProviderRevoker,
  type NativeProviderSessionRevoker,
} from './native-provider-revocation-helper';
import {
  issueNativeCaptureLease,
  nativeLeaseSchool,
} from './native-capture-lease.helper';
import * as custody from './native-custody-audit.helper';

type Scope = {
  userId: string;
  tenantId: string | null;
  providerSessionId: string;
};
type Seen = { id: string | null };
type Row = {
  session_id: string;
  consumed_at: Date | null;
  provider_pending: boolean;
};
const digest = (capability: string) =>
  createHash('sha256').update(capability).digest('hex');
export const nativeDenied = () =>
  new UnauthorizedException('Native session denied');
/**
 * The capability route is @Public (the credential is the body capability, not
 * an authentication scheme), so a refused capability or credential channel is
 * a typed 400 and never an auth challenge the published contract must hide.
 */
export const nativeRevocationRefused = () =>
  new BadRequestException({
    code: 'NATIVE_REVOCATION_REFUSED',
    message: 'Native revocation refused',
  });
const ack = (pending: boolean) => ({
  status: 'REVOKED' as const,
  providerRevocation: pending ? ('PENDING' as const) : ('REVOKED' as const),
});

/** Durable session-scoped cutoff; a terminal provider session cannot bind again. */
export class NativeSessionService {
  constructor(
    private readonly db: Pick<PrismaService, '$transaction'>,
    private readonly online: NativeOnlineProviderRevoker,
    private readonly deferred: NativeProviderSessionRevoker = new DisabledNativeProviderSessionRevoker(),
    /** ADR-012 O3 profile evidence; 0 (no approved length) issues no active lease. */
    private readonly captureLeaseMs = 0,
  ) {}

  async bind(scope: Scope, expiresAt: Date, generation?: string) {
    const seen: Seen = { id: null }; // F18: a refusal names only a same-scope row
    const work = () => this.bindOnce(scope, expiresAt, seen, generation);
    const refused = () => custody.bindRefused(scope, seen.id);
    return custody.withNativeCustodyRefusal(this.db, work, refused);
  }

  private bindOnce(
    scope: Scope,
    expiresAt: Date,
    seen: Seen,
    generation?: string,
  ) {
    const capability = issueNativeCapability(scope);
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, scope);
      const rows = await tx.$queryRaw<
        { id: string; is_active: boolean; ended_at: Date | null }[]
      >`
        SELECT id, is_active, ended_at FROM public.user_sessions
        WHERE user_id = ${scope.userId}::uuid AND session_token = ${scope.providerSessionId}
          AND tenant_id IS NOT DISTINCT FROM ${scope.tenantId}::uuid FOR UPDATE`;
      seen.id = rows[0]?.id ?? null;
      if (rows[0] && (!rows[0].is_active || rows[0].ended_at))
        throw nativeDenied();
      let sessionId: string | undefined = rows[0]?.id;
      if (!sessionId) {
        // user_sessions_user_token_uniq is (user_id, session_token): a token
        // already tracked under another tenant must never be adopted, and its
        // unique violation must not surface as a 500 that hints at it.
        const inserted = await tx.$queryRaw<{ id: string }[]>`
        INSERT INTO public.user_sessions(user_id, tenant_id, session_token, expires_at, is_active)
        VALUES (${scope.userId}::uuid, ${scope.tenantId}::uuid, ${scope.providerSessionId}, ${expiresAt}, true)
        ON CONFLICT (user_id, session_token) DO NOTHING
        RETURNING id`;
        if (!inserted[0]) throw nativeDenied();
        sessionId = inserted[0].id;
      }
      await tx.$executeRaw`
        INSERT INTO public.native_session_revocations(session_id, tenant_id, user_id, provider_session_id, capability_hash)
        VALUES (${sessionId}::uuid, ${scope.tenantId}::uuid, ${scope.userId}::uuid, ${scope.providerSessionId}, ${digest(capability)})
        ON CONFLICT (session_id) DO UPDATE SET capability_hash = EXCLUDED.capability_hash
        WHERE native_session_revocations.tenant_id IS NOT DISTINCT FROM ${scope.tenantId}::uuid
          AND native_session_revocations.user_id = ${scope.userId}::uuid
          AND native_session_revocations.provider_session_id = ${scope.providerSessionId}
          AND native_session_revocations.consumed_at IS NULL`;
      await custody.recordBind(tx, scope, sessionId);
      // Issued only after the session passed the terminal-session check above.
      const captureLease = issueNativeCaptureLease({
        scope,
        schoolId: await nativeLeaseSchool(tx, scope),
        generation,
        leaseMs: this.captureLeaseMs,
        now: new Date(),
      });
      return { sessionId, revocationCapability: capability, captureLease };
    });
  }

  async logout(scope: Scope, sessionId: string, accessToken: string) {
    const refused = () => custody.logoutRefused(scope, sessionId);
    const cut = () =>
      this.db.$transaction(async (tx) => {
        await this.lock(tx, scope);
        await this.cutoff(tx, scope, sessionId);
        await custody.recordLogout(tx, scope, sessionId);
      });
    await custody.withNativeCustodyRefusal(this.db, cut, refused);
    // Cutoff commits BEFORE provider I/O. A timeout must not resurrect API access.
    try {
      await this.online.revoke(accessToken);
    } catch (error) {
      await custody.recordProviderFailure(this.db, error, scope, sessionId);
      throw error;
    }
    await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`
      UPDATE public.native_session_revocations SET provider_pending = false
      WHERE session_id = ${sessionId}::uuid AND user_id = ${scope.userId}::uuid
        AND tenant_id IS NOT DISTINCT FROM ${scope.tenantId}::uuid
        AND provider_session_id = ${scope.providerSessionId}`;
      await custody.recordProviderRevoked(tx, scope, sessionId);
    });
    return ack(false);
  }

  /**
   * Public capability consumption: the capability is the credential, so every
   * refusal (unknown, forged, rotated-out, or a vanished session) is the route's
   * typed 400 instead of an auth challenge it does not own.
   */
  async revoke(scope: Scope, sessionId: string, capability: string) {
    try {
      return await this.db.$transaction(async (tx) => {
        await this.lock(tx, scope);
        const rows = await tx.$queryRaw<Row[]>`
        SELECT session_id, consumed_at, provider_pending FROM public.native_session_revocations
        WHERE session_id = ${sessionId}::uuid AND user_id = ${scope.userId}::uuid
          AND tenant_id IS NOT DISTINCT FROM ${scope.tenantId}::uuid
          AND provider_session_id = ${scope.providerSessionId}
          AND capability_hash = ${digest(capability)} FOR UPDATE`;
        const row = rows[0];
        if (!row) throw nativeDenied();
        // The whole capability matched, so its scope is verified (ADR-012 F18).
        await custody.recordPresented(tx, scope, sessionId, !!row.consumed_at);
        // Terminal acknowledgement only: replay changes no state, calls no provider.
        if (row.consumed_at) return ack(row.provider_pending);
        await this.cutoff(tx, scope, sessionId);
        await this.deferred.revoke({ ...scope, sessionId });
        return ack(true);
      });
    } catch (error) {
      if (!(error instanceof UnauthorizedException)) throw error;
      // Never echoes the capability: the presented session id is the only key.
      await custody.recordPresenterRefused(this.db, sessionId);
      throw nativeRevocationRefused();
    }
  }

  private lock(tx: Prisma.TransactionClient, scope: Scope) {
    return tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('brightpath-user-session'), hashtext(${`${scope.userId}:${scope.providerSessionId}`}))`;
  }

  private async cutoff(
    tx: Prisma.TransactionClient,
    scope: Scope,
    sessionId: string,
  ) {
    const updated = await tx.$executeRaw`
      UPDATE public.user_sessions SET is_active = false,
        ended_at = COALESCE(ended_at, clock_timestamp()), updated_at = clock_timestamp()
      WHERE id = ${sessionId}::uuid AND user_id = ${scope.userId}::uuid
        AND tenant_id IS NOT DISTINCT FROM ${scope.tenantId}::uuid
        AND session_token = ${scope.providerSessionId}`;
    if (updated !== 1) throw nativeDenied();
    await tx.$executeRaw`
      UPDATE public.native_session_revocations SET consumed_at = COALESCE(consumed_at, clock_timestamp())
      WHERE session_id = ${sessionId}::uuid AND user_id = ${scope.userId}::uuid
        AND tenant_id IS NOT DISTINCT FROM ${scope.tenantId}::uuid
        AND provider_session_id = ${scope.providerSessionId}`;
  }
}
