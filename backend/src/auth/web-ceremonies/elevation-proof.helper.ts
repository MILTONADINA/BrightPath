import type { Prisma } from '@prisma/client';
import type { ControlAuditFact } from '../../cohort-profiles/control-plane-audit.helper';
import type { SessionElevationStore } from '../web-credentials/session-elevation.store';
import {
  ELEVATION_METHOD,
  PLATFORM_ELEVATION_PURPOSES,
  RELEASE_CONTROL_ELEVATION_PURPOSE,
  purposeScopeMatches,
  releaseControlBindingRefusal,
  type ElevationPurpose,
  type ReleaseControlBinding,
} from '../web-credentials/session-elevation.policy';
import { CEREMONY_LIMITS, type BudgetPurpose } from './ceremony-catalogue';
import type { CeremonyBudgetStore } from './ceremony-budget.store';
import type { CeremonyContext } from './ceremony-context.helper';
import { totpStep } from './ceremony-digest.helper';
import {
  elevationRequired,
  mfaVerificationFailed,
} from './ceremony-errors.helper';
import type { WebCeremonyProviderPort } from './ceremony-provider.port';
import {
  CEREMONY_SIGNALS,
  type CeremonySignalSink,
} from './ceremony-signals.helper';
import type { MfaBindingStore } from './mfa-binding.store';
import { mfaSessionGeneration } from './mfa-handle-rotation.helper';

export interface ElevationProofDeps {
  readonly bindings: MfaBindingStore;
  readonly budget: CeremonyBudgetStore;
  readonly provider: WebCeremonyProviderPort;
  readonly elevations: Pick<SessionElevationStore, 'grant'>;
  readonly signals: CeremonySignalSink;
  /**
   * True when the principal holds a LIVE platform-operator grant in the grant
   * store (never a role label). Absent = no one may elevate for a platform
   * purpose (fail closed).
   */
  readonly platformOperator?: (
    userId: string,
    nowMs: number,
  ) => Promise<boolean>;
  /**
   * ADR-007 Amendment 4: true when the principal holds a LIVE release-owner
   * grant. Absent = no one may elevate for PLATFORM_RELEASE_CONTROL.
   */
  readonly releaseOwner?: (userId: string, nowMs: number) => Promise<boolean>;
  /** Point 7: only first-school provisioning may obtain a bound lifecycle proof. */
  readonly firstSchoolProvisioning?: (
    userId: string,
    nowMs: number,
    binding: ReleaseControlBinding,
  ) => Promise<boolean>;
  /** Platform-scope audit sink (control_plane_audit_facts: no tenant column). */
  readonly platformAudit?: (
    fact: ControlAuditFact,
    tx?: Prisma.TransactionClient,
  ) => Promise<void>;
  readonly now?: () => number;
  readonly completePending?: (
    ctx: CeremonyContext,
    binding: ReleaseControlBinding | null,
    tx?: Prisma.TransactionClient,
  ) => Promise<void>;
}

const BUDGET: Record<ElevationPurpose, BudgetPurpose> = {
  ROLE_GRANT: 'ELEVATE_ROLE_GRANT',
  FACTOR_CHANGE: 'ELEVATE_FACTOR_CHANGE',
  TENANT_LIFECYCLE: 'ELEVATE_TENANT_LIFECYCLE',
  // Shares the role-grant verification budget.
  SCHOOL_DUTY: 'ELEVATE_ROLE_GRANT',
  // Shares the role-grant verification budget; the principal is tenant-less.
  PLATFORM_ROLE_GRANT: 'ELEVATE_ROLE_GRANT',
  PLATFORM_TENANT_LIFECYCLE: 'ELEVATE_TENANT_LIFECYCLE',
  // Shares the role-grant verification budget; the principal is tenant-less.
  PLATFORM_RELEASE_CONTROL: 'ELEVATE_ROLE_GRANT',
};

/**
 * Feature 42 FR-014 (with FR-009 / FR-010): server elevation is created ONLY
 * from a server-verified current password plus a fresh TOTP code on one of
 * the principal's ACTIVE factors, for one purpose, on the exact current
 * session. The proof method is the constant PASSWORD_TOTP; there is no input
 * through which a client can declare a method, so a local biometric success,
 * a notification acceptance, SMS or email can never create elevation (the DTO
 * additionally rejects any such field under forbidNonWhitelisted).
 * INV-AUTHZ-044: a tenant-less session may elevate ONLY for a platform purpose
 * and only for a live platform operator grant; a tenant session only for tenant purposes.
 */
export class ElevationProofCeremony {
  private readonly now: () => number;

  constructor(private readonly deps: ElevationProofDeps) {
    this.now = deps.now ?? Date.now;
  }

  /** Typed denial signal: ceremony + closed reason code, no identifiers. */
  private deny(reason: string): void {
    this.deps.signals.emit({
      signal: CEREMONY_SIGNALS.CEREMONY_DENIED,
      ceremony: 'ELEVATE',
      reason,
    });
  }

  async elevate(
    ctx: CeremonyContext,
    purpose: ElevationPurpose,
    proof: { password: string; factorRef: string; code: string },
    binding: ReleaseControlBinding | null = null,
  ): Promise<{ expiresAt: Date }> {
    if (!purposeScopeMatches(purpose, ctx.tenantId)) {
      this.deny('ELEVATION_SCOPE_MISMATCH');
      throw elevationRequired();
    }
    // R1 / point 7: only release control and first-school provisioning bind an operation.
    if (releaseControlBindingRefusal(purpose, binding) !== null) {
      this.deny('ELEVATION_BINDING_INVALID');
      throw elevationRequired();
    }
    if (
      purpose === 'PLATFORM_TENANT_LIFECYCLE' &&
      binding !== null &&
      !(await this.deps.firstSchoolProvisioning?.(
        ctx.userId,
        this.now(),
        binding,
      ))
    ) {
      this.deny('ELEVATION_NOT_FIRST_SCHOOL');
      throw elevationRequired();
    }
    if (
      PLATFORM_ELEVATION_PURPOSES.includes(purpose) &&
      !(await this.deps.platformOperator?.(ctx.userId, this.now()))
    ) {
      this.deny('ELEVATION_NOT_OPERATOR');
      throw elevationRequired();
    }
    if (
      purpose === RELEASE_CONTROL_ELEVATION_PURPOSE &&
      !(await this.deps.releaseOwner?.(ctx.userId, this.now()))
    ) {
      this.deny('ELEVATION_NOT_RELEASE_OWNER');
      throw elevationRequired();
    }
    const factor = (await this.deps.bindings.active(ctx.userId)).find(
      (f) => f.id === proof.factorRef,
    );
    if (!factor) throw mfaVerificationFailed();
    const reservation = await this.deps.budget.reserve(
      ctx.userId,
      BUDGET[purpose],
      this.now(),
    );
    let verified = false;
    let granted: { expiresAt: Date } | undefined;
    try {
      // Both halves are always evaluated so timing does not reveal which failed.
      if (this.deps.provider.assure) {
        verified = await this.deps.provider.assure(
          ctx,
          factor.providerFactorId,
          proof.code,
          proof.password,
          async (tx) => {
            if (
              !(await this.deps.bindings.recordStep(
                factor,
                totpStep(this.now(), CEREMONY_LIMITS.totpStepMs),
                tx,
              ))
            )
              return false;
            // INV-SEC-217: purpose authority and its audit share the custody
            // transaction, before the replacement handle can be published.
            granted = await this.grant(ctx, purpose, factor, binding, tx);
            return true;
          },
        );
      } else {
        const [password, totp] = await Promise.all([
          this.deps.provider
            .verifyPassword(ctx.userId, proof.password)
            .catch(() => false),
          this.deps.provider
            .verifyTotp(ctx.userId, factor.providerFactorId, proof.code)
            .catch(() => false),
        ]);
        verified = password === true && totp === true;
      }
    } catch {
      verified = false;
    }
    const step = totpStep(this.now(), CEREMONY_LIMITS.totpStepMs);
    // Single-use per time step: a replayed code in the same step loses here.
    if (
      !verified ||
      (this.deps.provider.assure && !granted) ||
      (!this.deps.provider.assure &&
        !(await this.deps.bindings.recordStep(factor, step)))
    ) {
      await this.deps.budget.fail(reservation);
      throw mfaVerificationFailed();
    }
    await this.deps.budget.release(reservation);
    granted ??= await this.grant(ctx, purpose, factor, binding);
    this.deps.signals.emit({
      signal: CEREMONY_SIGNALS.ELEVATION_GRANTED,
      ceremony: 'ELEVATE',
      reason: purpose,
    });
    return granted;
  }

  private async grant(
    ctx: CeremonyContext,
    purpose: ElevationPurpose,
    factor: { providerFactorId: string; factorVersion: number },
    binding: ReleaseControlBinding | null,
    tx?: Prisma.TransactionClient,
  ): Promise<{ expiresAt: Date }> {
    const granted = await this.deps.elevations.grant(
      {
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        sessionId: ctx.sessionId,
        // The replacement is not published until the outer custody commit.
        sessionGeneration: tx ? ctx.generation + 1 : mfaSessionGeneration(ctx),
      },
      purpose,
      { id: factor.providerFactorId, version: factor.factorVersion },
      ELEVATION_METHOD,
      this.now(),
      binding,
      tx,
    );
    if (PLATFORM_ELEVATION_PURPOSES.includes(purpose)) {
      // Platform scope has no tenant: control-plane audit (actor id + purpose only).
      const fact: ControlAuditFact = {
        action: 'access.platform_elevation.granted',
        resource_type: 'session_elevation',
        resource_id: null,
        outcome_code: 'GRANTED',
        actor_id: ctx.userId,
        // Ruling R1: what the operator approved is recorded with the grant.
        details: binding
          ? {
              purpose,
              idempotency_key: binding.idempotencyKey,
              evidence_digest: binding.evidenceDigest,
            }
          : { purpose },
      };
      if (tx) await this.deps.platformAudit?.(fact, tx);
      else await this.deps.platformAudit?.(fact);
    }
    await this.deps.completePending?.(ctx, binding, tx);
    return granted;
  }
}
