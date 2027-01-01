import type { Prisma } from '@prisma/client';
import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  resolveCeremonyContext,
  type CeremonyContext,
} from '../web-ceremonies/ceremony-context.helper';
// The token module: the runtime itself imports from role-grants.
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.token';
import type { PurposeElevationRuntime } from '../web-credentials/purpose-elevation.helper';
import type {
  ActingSession,
  TenantOwnerStepUp,
  TenantOwnerStepUpSource,
} from './authority-source.ports';

/**
 * Feature 30 FR-049: the tenant owner's step-up is the TENANT_LIFECYCLE
 * elevation (password plus fresh TOTP) of the acting BFF session. The verifier
 * enforces the 15-minute window, purpose, session, generation and factor, so a
 * live answer is reported as verified at the instant of this decision. A
 * missing runtime or request, an unresolvable session, another principal or
 * another tenant answers null.
 */
@Injectable()
export class SessionElevationTenantOwnerStepUp implements TenantOwnerStepUpSource {
  constructor(
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: PurposeElevationRuntime | null = null,
  ) {}

  async latestStepUp(
    personId: string,
    tenantId: string,
    capability: string,
    _tx?: unknown,
    acting?: ActingSession,
  ): Promise<TenantOwnerStepUp | null> {
    if (!this.runtime || !acting?.request) return null;
    let ctx: CeremonyContext;
    try {
      ctx = await resolveCeremonyContext(this.runtime.context, acting.request);
    } catch {
      return null;
    }
    if (ctx.userId !== personId || ctx.tenantId !== tenantId) return null;
    const { purposeElevation } = this.runtime;
    const tx = acting.tx as Prisma.TransactionClient | undefined;
    const elevated = tx
      ? await purposeElevation.isElevated(ctx, 'TENANT_LIFECYCLE', tx)
      : await purposeElevation.isElevated(ctx, 'TENANT_LIFECYCLE');
    if (!elevated) return null;
    return {
      personId,
      tenantId,
      capability,
      factor: 'TOTP',
      verifiedAt: acting.now,
      expiresAt: new Date(acting.now.getTime() + 1),
    };
  }
}
