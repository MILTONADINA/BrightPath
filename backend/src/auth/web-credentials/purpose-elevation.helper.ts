import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import {
  resolveCeremonyContext,
  type CeremonyContext,
  type CeremonyContextDeps,
} from '../web-ceremonies/ceremony-context.helper';
import { elevationRequired } from '../web-ceremonies/ceremony-errors.helper';
import type { MfaBindingStore } from '../web-ceremonies/mfa-binding.store';
import {
  PLATFORM_ELEVATION_PURPOSES,
  RELEASE_CONTROL_ELEVATION_PURPOSE,
  purposeScopeMatches,
  type ElevationPurpose,
  type ReleaseControlBinding,
} from './session-elevation.policy';
import type { SessionElevationStore } from './session-elevation.store';

export interface PurposeElevationDeps {
  readonly bindings: Pick<MfaBindingStore, 'active'>;
  readonly elevations: Pick<SessionElevationStore, 'decide'>;
  readonly consumeInvitation?: SessionElevationStore['consumeInvitation'];
  /**
   * INV-AUTHZ-044: re-read at USE time for a platform purpose. True only while
   * the principal still holds a live platform-operator grant (and live
   * profile). Absent = a platform elevation is never honoured.
   */
  readonly platformOperator?: (
    userId: string,
    nowMs: number,
    tx?: Prisma.TransactionClient,
  ) => Promise<boolean>;
  /**
   * ADR-007 Amendment 4: re-read at USE time for PLATFORM_RELEASE_CONTROL.
   * True only while the principal holds a live release-owner grant. Absent =
   * a release-control elevation is never honoured.
   */
  readonly releaseOwner?: (userId: string, nowMs: number) => Promise<boolean>;
  readonly now?: () => number;
}

/**
 * Feature 42 FR-009 / US-42.4: decides whether the exact current BFF session
 * holds a live elevation for one purpose. The scope (tenant, principal,
 * session id and generation) comes from the cookie the BFF intake admitted on
 * this request (resolveCeremonyContext), never from a header, body or claim.
 * The grant must match one of the principal's CURRENT active factors, so a
 * removed or replaced factor ends it; a refreshed (rotated) session has a new
 * generation, so a grant made before rotation is SESSION_ROTATED. A tenantless
 * session holds elevation only for a platform purpose and a tenant session
 * only for a tenant purpose (INV-AUTHZ-044); neither satisfies the other.
 */
export class PurposeElevationVerifier {
  private readonly now: () => number;

  constructor(private readonly deps: PurposeElevationDeps) {
    this.now = deps.now ?? Date.now;
  }

  async isElevated(
    ctx: CeremonyContext,
    purpose: ElevationPurpose,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    if (!purposeScopeMatches(purpose, ctx.tenantId)) return false;
    if (
      PLATFORM_ELEVATION_PURPOSES.includes(purpose) &&
      !(await this.deps.platformOperator?.(ctx.userId, this.now(), tx))
    )
      return false;
    if (
      purpose === RELEASE_CONTROL_ELEVATION_PURPOSE &&
      !(await this.deps.releaseOwner?.(ctx.userId, this.now()))
    )
      return false;
    const actives = await this.deps.bindings.active(ctx.userId, tx);
    for (const factor of actives) {
      const decision = await this.deps.elevations.decide(
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          sessionId: ctx.sessionId,
          sessionGeneration: ctx.generation,
          purpose,
          currentFactor: {
            id: factor.providerFactorId,
            version: factor.factorVersion,
          },
        },
        this.now(),
        tx,
      );
      if (decision.elevated) return true;
    }
    return false;
  }

  /** INV-SEC-268: exact binding, never a purpose-only grant; spend before effects. */
  async consumeInvitation(
    ctx: CeremonyContext,
    binding: ReleaseControlBinding,
  ): Promise<boolean> {
    if (
      ctx.tenantId !== null ||
      !(await this.deps.platformOperator?.(ctx.userId, this.now()))
    )
      return false;
    for (const factor of await this.deps.bindings.active(ctx.userId)) {
      if (
        await this.deps.consumeInvitation?.(
          {
            tenantId: null,
            userId: ctx.userId,
            sessionId: ctx.sessionId,
            sessionGeneration: ctx.generation,
            purpose: 'PLATFORM_ROLE_GRANT',
            currentFactor: {
              id: factor.providerFactorId,
              version: factor.factorVersion,
            },
          },
          binding,
          this.now(),
        )
      )
        return true;
    }
    return false;
  }
}

/** The slice of the ceremonies runtime the elevation guards need. */
export interface PurposeElevationRuntime {
  readonly context: CeremonyContextDeps;
  readonly purposeElevation: PurposeElevationVerifier;
}

/**
 * Throws 403 AUTH.ELEVATION.REQUIRED unless the BFF request holds a live
 * elevation for `purpose`. There is no fallback to the older purpose-free
 * reauth proof: a missing runtime, an unresolvable session context or a
 * denied decision all deny.
 */
export async function requirePurposeElevation(
  runtime: PurposeElevationRuntime | null,
  request: Request,
  purpose: ElevationPurpose | null,
): Promise<void> {
  if (!runtime || !purpose) throw elevationRequired();
  let ctx: CeremonyContext;
  try {
    ctx = await resolveCeremonyContext(runtime.context, request);
  } catch {
    throw elevationRequired();
  }
  if (!(await runtime.purposeElevation.isElevated(ctx, purpose)))
    throw elevationRequired();
}
