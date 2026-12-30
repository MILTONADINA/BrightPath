import type { BffSessionStore } from '../bff-session.store';
import { checkFactorEnrolmentBinding } from '../web-credentials/elevation-fallback.policy';
import type { SessionElevationStore } from '../web-credentials/session-elevation.store';
import { CEREMONY_LIMITS } from './ceremony-catalogue';
import type { CeremonyBudgetStore } from './ceremony-budget.store';
import type { CeremonyContext } from './ceremony-context.helper';
import { totpStep } from './ceremony-digest.helper';
import {
  ceremonyDisabled,
  elevationRequired,
  mfaBindingMismatch,
  mfaFactorLimit,
  mfaFactorNotPending,
  mfaVerificationFailed,
} from './ceremony-errors.helper';
import type { WebCeremonyProviderPort } from './ceremony-provider.port';
import {
  CEREMONY_SIGNALS,
  type CeremonySignalSink,
} from './ceremony-signals.helper';
import type { FactorBindingRow, MfaBindingStore } from './mfa-binding.store';

export interface MfaCeremonyDeps {
  readonly bindings: MfaBindingStore;
  readonly budget: CeremonyBudgetStore;
  readonly provider: WebCeremonyProviderPort;
  readonly elevations: Pick<
    SessionElevationStore,
    'decide' | 'endAssuranceOnFactorChange'
  >;
  readonly sessions: Pick<BffSessionStore, 'revokeAll'>;
  readonly signals: CeremonySignalSink;
  readonly now?: () => number;
  readonly pendingElevation?: (
    ctx: CeremonyContext,
    factorRef: string,
  ) => Promise<boolean>;
}

export interface MfaEnrolment {
  readonly factorRef: string;
  readonly otpauthUri: string;
  readonly expiresAt: Date;
}

/**
 * Feature 42 MFA enrol / verify / replace (FR-001, FR-010, US-42.4 scenario
 * BP-BLUEPRINT-0150-R02). Every step is bound to the exact current session
 * and principal; a swapped browser, subject, tenant or stale session is
 * denied and the pending enrolment abandoned. Verification shares the budget
 * of 3 failures per 900 s per principal and purpose, and a TOTP code is
 * single-use within its time step. The first factor needs no elevation; any
 * further factor and every replacement need a live FACTOR_CHANGE elevation
 * (tenant-scoped, so identity-scope sessions cannot add or replace factors).
 * A completed replacement ends every elevation and every session.
 */
export class MfaCeremony {
  private readonly now: () => number;

  constructor(private readonly deps: MfaCeremonyDeps) {
    this.now = deps.now ?? Date.now;
  }

  private async factorChangeElevated(
    ctx: CeremonyContext,
    actives: FactorBindingRow[],
  ) {
    if (ctx.tenantId === null) return false;
    for (const factor of actives) {
      const decision = await this.deps.elevations.decide(
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          sessionId: ctx.sessionId,
          sessionGeneration: ctx.generation,
          purpose: 'FACTOR_CHANGE',
          currentFactor: {
            id: factor.providerFactorId,
            version: factor.factorVersion,
          },
        },
        this.now(),
      );
      if (decision.elevated) return true;
    }
    return false;
  }

  private async begin(
    ctx: CeremonyContext,
    intentId: string,
    replaces: string | null,
  ) {
    const { factorId, otpauthUri } = await this.deps.provider.enrollTotp(
      ctx.userId,
      ctx,
    );
    const expiresAt = new Date(this.now() + CEREMONY_LIMITS.enrolmentPendingMs);
    const ref = await this.deps.bindings.createPending({
      userId: ctx.userId,
      providerFactorId: factorId,
      sessionId: ctx.sessionId,
      generation: ctx.generation,
      handleDigest: ctx.handleDigest,
      tenantId: ctx.tenantId,
      replacesBindingId: replaces,
      intentId,
      pendingExpiresAt: expiresAt,
    });
    if (ref === null) throw mfaFactorNotPending();
    return { factorRef: ref, otpauthUri, expiresAt };
  }

  async enroll(ctx: CeremonyContext, intentId: string): Promise<MfaEnrolment> {
    const actives = await this.deps.bindings.active(ctx.userId);
    if (actives.length >= CEREMONY_LIMITS.maxActiveFactors)
      throw mfaFactorLimit();
    if (actives.length > 0 && !(await this.factorChangeElevated(ctx, actives)))
      throw elevationRequired();
    return this.begin(ctx, intentId, null);
  }

  async replace(
    ctx: CeremonyContext,
    factorRef: string,
    intentId: string,
  ): Promise<MfaEnrolment> {
    // INV-SEC-274: ownership (409) and FACTOR_CHANGE step-up (403) decide
    // first, so a foreign factor reference or a caller without step-up never
    // learns how replacement is provisioned.
    const actives = await this.deps.bindings.active(ctx.userId);
    const target = actives.find((f) => f.id === factorRef);
    if (!target) throw mfaFactorNotPending();
    if (!(await this.factorChangeElevated(ctx, actives)))
      throw elevationRequired();
    // Provider replacement needs an atomic provider remove + revoke-all that
    // this adapter does not offer: the registered disabled refusal, never 5xx.
    if (this.deps.provider.assure) throw ceremonyDisabled();
    return this.begin(ctx, intentId, target.id);
  }

  async verify(
    ctx: CeremonyContext,
    factorRef: string,
    code: string,
  ): Promise<{
    status: 'ACTIVATED' | 'REPLACED' | 'VERIFIED';
    sessionsRevoked: boolean;
  }> {
    const binding = await this.deps.bindings.find(ctx.userId, factorRef);
    if (
      binding?.status === 'ACTIVE' &&
      (await this.deps.pendingElevation?.(ctx, factorRef))
    ) {
      await this.challenge(ctx, factorRef, code);
      return { status: 'VERIFIED', sessionsRevoked: false };
    }
    if (!binding || binding.status !== 'PENDING') throw mfaFactorNotPending();
    if (
      binding.enrolmentSessionId === null ||
      binding.enrolmentGeneration === null ||
      binding.enrolmentHandleDigest === null
    )
      throw mfaFactorNotPending();
    // INV-TENANCY-012: tenants are compared exactly, null included. A
    // tenantless platform principal completes its own tenantless enrolment;
    // any mismatch (tenant to null, null to tenant, A to B) is TENANT_SWAPPED.
    const bound = checkFactorEnrolmentBinding(
      {
        userId: binding.userId,
        tenantId: binding.enrolmentTenantId,
        sessionId: binding.enrolmentSessionId,
        sessionGeneration: binding.enrolmentGeneration,
        handleDigest: binding.enrolmentHandleDigest,
      },
      {
        userId: ctx.userId,
        tenantId: ctx.tenantId,
        sessionId: ctx.sessionId,
        sessionGeneration: ctx.generation,
        handleDigest: ctx.handleDigest,
      },
    );
    if (!bound.bound) {
      await this.deps.bindings.abandon(ctx.userId, binding.id);
      this.deps.signals.emit({
        signal: CEREMONY_SIGNALS.CEREMONY_DENIED,
        ceremony: 'MFA_VERIFY',
        reason: bound.reason,
        ref: binding.id,
      });
      throw mfaBindingMismatch();
    }
    if (binding.replacesBindingId && this.deps.provider.assure) {
      // INV-SEC-274 applies to resumed replacements too: revalidate custody,
      // ownership and fresh step-up before disclosing provider support.
      const actives = await this.deps.bindings.active(ctx.userId);
      if (!actives.some((factor) => factor.id === binding.replacesBindingId))
        throw mfaFactorNotPending();
      if (!(await this.factorChangeElevated(ctx, actives)))
        throw elevationRequired();
      throw ceremonyDisabled();
    }
    const purpose = binding.replacesBindingId ? 'MFA_REPLACE' : 'MFA_ENROLL';
    const reservation = await this.deps.budget.reserve(
      ctx.userId,
      purpose,
      this.now(),
    );
    let ok = false;
    const step = totpStep(this.now(), CEREMONY_LIMITS.totpStepMs);
    try {
      ok = this.deps.provider.assure
        ? await this.deps.provider.assure(
            ctx,
            binding.providerFactorId,
            code,
            undefined,
            (tx) => this.deps.bindings.activate(binding, step, this.now(), tx),
          )
        : await this.deps.provider.verifyTotp(
            ctx.userId,
            binding.providerFactorId,
            code,
          );
    } catch {
      ok = false;
    }
    if (
      !ok ||
      (!this.deps.provider.assure &&
        !(await this.deps.bindings.activate(binding, step, this.now())))
    ) {
      await this.deps.budget.fail(reservation);
      throw mfaVerificationFailed();
    }
    await this.deps.budget.release(reservation);
    if (!binding.replacesBindingId) {
      this.deps.signals.emit({
        signal: CEREMONY_SIGNALS.MFA_ENROLLED,
        ceremony: 'MFA_VERIFY',
        reason: 'ACTIVATED',
        ref: binding.id,
      });
      return { status: 'ACTIVATED', sessionsRevoked: false };
    }
    return this.finishReplacement(ctx, binding);
  }

  async factors(ctx: CeremonyContext): Promise<Array<{ factor_ref: string }>> {
    return (await this.deps.bindings.active(ctx.userId)).map((f) => ({
      factor_ref: f.id,
    }));
  }

  async challenge(
    ctx: CeremonyContext,
    factorRef: string,
    code: string,
  ): Promise<void> {
    const factor = (await this.deps.bindings.active(ctx.userId)).find(
      (f) => f.id === factorRef,
    );
    if (!factor || !this.deps.provider.assure) throw mfaVerificationFailed();
    const reservation = await this.deps.budget.reserve(
      ctx.userId,
      'MFA_ENROLL',
      this.now(),
    );
    const ok = await this.deps.provider.assure(
      ctx,
      factor.providerFactorId,
      code,
      undefined,
      (tx) =>
        this.deps.bindings.recordStep(
          factor,
          totpStep(this.now(), CEREMONY_LIMITS.totpStepMs),
          tx,
        ),
    );
    if (!ok) {
      await this.deps.budget.fail(reservation);
      throw mfaVerificationFailed();
    }
    await this.deps.budget.release(reservation);
  }

  private async finishReplacement(
    ctx: CeremonyContext,
    binding: FactorBindingRow,
  ) {
    const old = await this.deps.bindings.find(
      ctx.userId,
      binding.replacesBindingId!,
    );
    if (old)
      await this.deps.provider
        .removeFactor(ctx.userId, old.providerFactorId, ctx)
        .catch(() => undefined);
    // FR-010 / US-42.4: replacement ends every elevation and every session.
    if (ctx.tenantId !== null)
      await this.deps.elevations.endAssuranceOnFactorChange(
        { tenantId: ctx.tenantId, userId: ctx.userId },
        this.now(),
      );
    await this.deps.sessions.revokeAll(ctx.userId);
    this.deps.signals.emit({
      signal: CEREMONY_SIGNALS.MFA_REPLACED,
      ceremony: 'MFA_REPLACE',
      reason: 'REPLACED',
      ref: binding.id,
    });
    return { status: 'REPLACED' as const, sessionsRevoked: true };
  }
}
