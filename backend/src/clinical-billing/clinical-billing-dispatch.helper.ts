import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  BillingDispatchPort,
  BillingDispatchState,
} from './clinical-billing.ports';

/**
 * FR-011 (INV-CONC-002, INV-CONC-008): the hand-off of an obligation to the
 * finance projection. An obligation is stored as 'pending' first; the outcome is
 * then recorded once. A pending or indeterminate outcome blocks a second
 * obligation for the same encounter and item until it is reconciled.
 */

/** A pending or indeterminate hand-off for the same encounter and item. */
export async function hasUnreconciledObligation(
  prisma: PrismaService,
  scope: {
    tenantId: string;
    organizationId: string;
    learnerId: string;
    encounterId: string;
    serviceItemRef: string;
  },
): Promise<boolean> {
  const prior = await prisma.clinical_service_obligations.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      learner_id: scope.learnerId,
      encounter_id: scope.encounterId,
      service_item_ref: scope.serviceItemRef,
      dispatch_state: { in: ['pending', 'indeterminate'] },
    },
    select: { id: true },
  });
  return prior !== null;
}

/** A port error is indeterminate, never sent; the port is called once and never retried. */
export async function dispatchObligationOnce(
  port: BillingDispatchPort,
  input: {
    tenantId: string;
    organizationId: string;
    obligationId: string;
    intentId: string;
  },
): Promise<BillingDispatchState> {
  try {
    return await port.dispatch(input);
  } catch {
    return 'indeterminate';
  }
}

/** Records the outcome once, guarded on tenant, school, id and the pending state. */
export async function recordObligationDispatch(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  id: string,
  state: BillingDispatchState,
): Promise<void> {
  const recorded = await prisma.clinical_service_obligations.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      organization_id: organizationId,
      dispatch_state: 'pending',
    },
    data: { dispatch_state: state },
  });
  if (recorded.count !== 1) {
    throw new ConflictException(
      'Obligation changed concurrently; reload the current record',
    );
  }
}
