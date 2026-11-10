import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import type { BffProviderExchange } from './bff-provider-exchange.helper';
import type { BffProviderCredentials } from './bff-session-crypto.helper';
import type { BffSessionAuthenticator } from './bff-session-authenticator';
import type { BffSessionStore } from './bff-session.store';
import type { SupabaseStrategy } from './supabase.strategy';
import type {
  BffMfaExchange,
  EnrolledTotp,
  MfaFactorSummary,
} from './bff-mfa-exchange.helper';
import { hasFreshElevation } from './bff-mfa-proof.helper';
import {
  CODE_ATTEMPT_BUDGET,
  type BffAttemptBudget,
} from './bff-attempt-budget.helper';
import { CeremonyAudit, type CeremonyScope } from './bff-ceremony-audit.helper';

export interface BffMfaPolicy {
  idleMs: number;
  absoluteMs: number;
  refreshAttemptMs: number;
}

type Principal = Awaited<ReturnType<BffSessionAuthenticator['authenticate']>>;

export interface BffRotatedSession {
  handle: string;
  principal: Principal;
  absoluteExpiresAt: Date;
}

const denied = () => new UnauthorizedException('Authentication failed');
const scopeOf = (principal: Principal): CeremonyScope => ({
  tenantId: principal.tenant_id,
  userId: principal.userId,
});
const stepUp = () =>
  new ForbiddenException({
    code: 'STEP_UP_REQUIRED',
    message: 'Fresh password and authenticator code are required.',
  });
const notEnrolled = () =>
  new ForbiddenException({
    code: 'MFA_FACTOR_NOT_ENROLLED',
    message: 'No authenticator is set up for this account.',
  });

/**
 * Factor lifecycle on the BFF session (FR-004, FR-011). Every provider call uses
 * the session's own custody; success rotates custody under the same binding so
 * the aal2 tokens replace the aal1 tokens (one coherent session transition).
 */
export class BffMfaLifecycle {
  constructor(
    private readonly store: Pick<
      BffSessionStore,
      | 'load'
      | 'claimRefresh'
      | 'finishRefresh'
      | 'failRefresh'
      | 'revoke'
      | 'revokeAll'
    >,
    private readonly provider: Pick<
      BffMfaExchange,
      | 'listFactors'
      | 'enrollTotp'
      | 'challengeFactor'
      | 'verifyFactor'
      | 'deleteFactor'
      | 'signOut'
    >,
    private readonly password: Pick<BffProviderExchange, 'password'>,
    private readonly strategy: Pick<
      SupabaseStrategy,
      'validateProviderAccessToken'
    >,
    private readonly authenticator: Pick<
      BffSessionAuthenticator,
      'authenticate'
    >,
    private readonly policy: BffMfaPolicy,
    private readonly now: () => number,
    private readonly budget: BffAttemptBudget,
    private readonly audit: Pick<CeremonyAudit, 'run'> = new CeremonyAudit(),
  ) {}

  /**
   * Returns the factor material once. A stale unverified TOTP factor is replaced
   * (its secret was shown once and cannot be recovered), so a lost enrolment
   * never blocks the account.
   */
  async enroll(handle: string): Promise<EnrolledTotp> {
    return this.audit.run('mfa.enroll', async (bind) => {
      const { principal, accessToken } = await this.current(handle);
      bind(scopeOf(principal));
      const factors = await this.provider.listFactors(accessToken);
      for (const f of factors) {
        if (f.type === 'totp' && f.status !== 'verified')
          await this.provider.deleteFactor(accessToken, f.id);
      }
      return this.provider.enrollTotp(accessToken);
    });
  }

  /**
   * Verifies a TOTP code for the current session and rotates to aal2 tokens.
   * A pending (unverified) factor is activated by its first correct code; a
   * verified factor is preferred when one exists.
   */
  async challenge(handle: string, code: string): Promise<BffRotatedSession> {
    return this.audit.run('mfa.challenge', async (bind) => {
      const { principal, accessToken } = await this.current(handle);
      bind(scopeOf(principal));
      await this.spendCodeAttempt(principal.userId);
      const factor = await this.challengeableTotp(accessToken);
      const tokens = await this.verifyCode(accessToken, factor, code);
      return this.rotate(handle, tokens);
    });
  }

  /**
   * Fresh password (a new password grant, verified to be the same user) plus a
   * TOTP code. The aal2 tokens of that grant become the BFF custody; the old
   * provider session is ended locally.
   */
  async elevate(
    handle: string,
    password: string,
    code: string,
  ): Promise<BffRotatedSession> {
    return this.audit.run('session.elevate', async (bind) => {
      const { principal, accessToken: previous } = await this.current(handle);
      bind(scopeOf(principal));
      // Counted before the password grant: the grant itself is a guess oracle.
      await this.spendCodeAttempt(principal.userId);
      const grant = await this.password.password(principal.email, password);
      const proven = await this.strategy
        .validateProviderAccessToken(grant.accessToken)
        .catch(() => null);
      if (
        proven === null ||
        proven.userId !== principal.userId ||
        proven.tenant_id !== principal.tenant_id
      ) {
        throw denied();
      }
      const tokens = await this.verifyFor(grant.accessToken, code).catch(
        async (error: unknown) => {
          await this.provider
            .signOut(grant.accessToken, 'local')
            .catch(() => undefined);
          throw error;
        },
      );
      const session = await this.rotate(handle, tokens);
      await this.provider.signOut(previous, 'local').catch(() => undefined); // Best effort; the BFF custody has moved on.
      return session;
    });
  }

  /**
   * Removes a factor only under a fresh elevation; ends every session of the user.
   * Each attempt spends the per-user code budget, as code and step-up do.
   */
  async remove(handle: string, factorId: string): Promise<void> {
    return this.audit.run('mfa.remove', async (bind) => {
      const { principal, accessToken } = await this.current(handle);
      bind(scopeOf(principal));
      await this.spendCodeAttempt(principal.userId);
      if (!hasFreshElevation(principal.amr, this.now())) throw stepUp();
      await this.provider.deleteFactor(accessToken, factorId);
      await this.store.revokeAll(principal.userId);
      await this.provider.signOut(accessToken, 'global').catch(() => undefined); // The BFF revocation above already ends the portal.
    });
  }

  private async current(
    handle: string,
  ): Promise<{ principal: Principal; accessToken: string }> {
    const principal = await this.authenticator.authenticate(handle);
    const material = await this.store.load(handle);
    return { principal, accessToken: material.credentials.accessToken };
  }

  /**
   * Per-user budget for code and step-up attempts (feature-34). Every attempt
   * counts, so a stolen session cannot guess codes across rotating sources.
   */
  private async spendCodeAttempt(userId: string): Promise<void> {
    const within = await this.budget.allow(
      'mfa-code',
      userId,
      CODE_ATTEMPT_BUDGET,
    );
    if (!within)
      throw new HttpException(
        {
          code: 'ATTEMPTS_EXCEEDED',
          message: 'Too many attempts. Try again later.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
  }

  private async verifiedTotp(accessToken: string): Promise<MfaFactorSummary> {
    const factors = await this.provider.listFactors(accessToken);
    const totp = factors.filter(
      (f) => f.type === 'totp' && f.status === 'verified',
    );
    if (totp.length === 0) throw notEnrolled();
    return totp[0];
  }

  /** Verified factor first; otherwise the pending one being activated. */
  private async challengeableTotp(
    accessToken: string,
  ): Promise<MfaFactorSummary> {
    const factors = await this.provider.listFactors(accessToken);
    const totp = factors.filter((f) => f.type === 'totp');
    const chosen =
      totp.find((f) => f.status === 'verified') ??
      totp.find((f) => f.status !== 'verified');
    if (!chosen) throw notEnrolled();
    return chosen;
  }

  private async verifyCode(
    accessToken: string,
    factor: MfaFactorSummary,
    code: string,
  ): Promise<BffProviderCredentials> {
    const challengeId = await this.provider.challengeFactor(
      accessToken,
      factor.id,
    );
    return this.provider.verifyFactor(
      accessToken,
      factor.id,
      challengeId,
      code,
    );
  }

  private async verifyFor(
    accessToken: string,
    code: string,
  ): Promise<BffProviderCredentials> {
    const factor = await this.verifiedTotp(accessToken);
    return this.verifyCode(accessToken, factor, code);
  }

  /** Same custody state machine as refresh: claim by CAS, then finish or fence. */
  private async rotate(
    handle: string,
    credentials: BffProviderCredentials,
  ): Promise<BffRotatedSession> {
    const deadline = new Date(this.now() + this.policy.refreshAttemptMs);
    const claim = await this.store.claimRefresh(handle, deadline);
    try {
      const idleExpiresAt = new Date(
        Math.min(
          this.now() + this.policy.idleMs,
          claim.absoluteExpiresAt.getTime(),
        ),
      );
      const session = await this.store.finishRefresh(
        claim,
        credentials,
        idleExpiresAt,
      );
      return {
        handle: session.handle,
        principal: await this.authenticator.authenticate(session.handle),
        absoluteExpiresAt: claim.absoluteExpiresAt,
      };
    } catch (error) {
      await this.store.failRefresh(claim).catch(() => undefined);
      await this.store.revoke(handle).catch(() => undefined);
      throw error;
    }
  }
}
