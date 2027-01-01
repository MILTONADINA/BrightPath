import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import {
  actor,
  authorize,
  refusedWhole,
  type PurchaseActor,
} from './purchase-access.helper';

type ApproverFamily = 'FINANCE_PURCHASE_ORDER' | 'FINANCE_SUPPLIER';

type Replay<Body> = {
  family: Parameters<typeof authorize>[2];
  /** The named-approver family when this body is an approval, else null. */
  approves: (body: Body) => ApproverFamily | null;
  stored: (
    tx: Prisma.TransactionClient,
    where: PurchaseActor['scope'] & { intent_id: string },
  ) => Promise<object | null>;
};

/**
 * A stored answer passes the same live read as the act: the duty and its second
 * factor at the acting school, the nomination for an approval, and the intent's
 * own row at that school.
 */
function replayed<Body extends { intent_id: string }>({
  family,
  approves,
  stored,
}: Replay<Body>): ReplayView {
  return (prisma, _tenantId, cached, context) =>
    refusedWhole(() => {
      const request = context?.switchToHttp().getRequest<Request>();
      // No request to judge the duty by: the stored answer is not given.
      if (!request) throw new ForbiddenException('Not recorded at this school');
      return prisma.$transaction(async (tx) => {
        const who = actor(request as unknown as SchoolCapabilityRequest);
        const body = request.body as Body;
        const nomination = approves(body);
        await authorize(tx, who, family, nomination !== null);
        if (nomination)
          await new NamedApproverService(
            prisma,
            request as never,
          ).requireNamedApprover(
            who.scope.organization_id,
            nomination,
            who.principal,
            tx,
          );
        if (!(await stored(tx, { ...who.scope, intent_id: body.intent_id })))
          throw new ForbiddenException('Not recorded at this school');
        return cached;
      });
    });
}

export const submitReplay = replayed<{ intent_id: string }>({
  family: 'purchase',
  approves: () => null,
  stored: (tx, where) =>
    tx.procurement_requests.findFirst({ where, select: { id: true } }),
});

export const decisionReplay = replayed<{ intent_id: string; action: string }>({
  family: 'purchase',
  approves: ({ action }) =>
    ['APPROVE', 'REJECT', 'CANCEL'].includes(action)
      ? 'FINANCE_PURCHASE_ORDER'
      : null,
  stored: (tx, where) =>
    tx.procurement_decisions.findFirst({
      where,
      select: { request_id: true },
    }),
});

export const supplierReplay = replayed<{ intent_id: string; action: string }>({
  family: 'supplier',
  approves: ({ action }) => (action === 'APPROVE' ? 'FINANCE_SUPPLIER' : null),
  stored: (tx, where) =>
    tx.procurement_supplier_events.findFirst({
      where,
      select: { supplier_id: true },
    }),
});

export const currencyReplay = replayed<{ intent_id: string; action: string }>({
  family: 'purchase_currency',
  approves: ({ action }) =>
    action === 'PUBLISH' ? 'FINANCE_PURCHASE_ORDER' : null,
  stored: (tx, where) =>
    tx.procurement_currencies.findFirst({ where, select: { id: true } }),
});
