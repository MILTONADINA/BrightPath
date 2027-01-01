import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import type { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { elevationRequired } from '../auth/web-ceremonies/ceremony-errors.helper';
import { beforeAnyWrite } from '../common/errors/no-effect.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import type { SessionElevationTenancyLifecycleStepUp } from './session-elevation-step-up.adapter';

export const PRICE_CATALOGUE_DUTIES = [
  'saas.price_catalog.draft',
  'saas.price_catalog.publish',
] as const;
export type PriceCatalogueDuty = (typeof PRICE_CATALOGUE_DUTIES)[number];

/**
 * The proof and the duty as they are NOW, in the writing transaction: what the
 * guards saw before the lock was waited for is not proof.
 */
export async function requireLivePriceCatalogueWriter(
  deps: {
    sources: AuthoritySourceResolver;
    elevation: SessionElevationTenancyLifecycleStepUp;
  },
  duty: PriceCatalogueDuty,
  request: Request,
  tx: Prisma.TransactionClient,
): Promise<void> {
  const actor = requestGrantPrincipalId(request);
  const sessionId =
    (request.user as { sessionId?: string | null } | undefined)?.sessionId ??
    null;
  if (
    !(await deps.elevation.hasFreshElevation(actor, duty, request, tx)) ||
    !(await loadSessionElevation(tx, actor, sessionId))
  )
    throw beforeAnyWrite(elevationRequired());
  const decision = await deps.sources.decide({
    capability: duty,
    personId: actor,
    tx,
    // The guard already recorded the roster mark; never a nested mark here.
    records: false,
  });
  if (!decision.granted)
    throw beforeAnyWrite(
      new ForbiddenException('LIFECYCLE.OPERATION.NOT_GRANTED'),
    );
}
