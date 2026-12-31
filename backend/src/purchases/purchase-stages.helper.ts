import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  type procurement_lines,
  type procurement_orders,
  type procurement_decisions,
} from '@prisma/client';
import type { NamedApproverService } from '../approver-grants/named-approver.service';
import { currencyMinorUnits } from '../staff/payroll/payroll-money';
import { authorize, type PurchaseActor } from './purchase-access.helper';
import type { PurchaseAction, PurchaseDecisionDto } from './purchases.dto';

type State = {
  requester_id: string;
  order: procurement_orders | null;
  decisions: procurement_decisions[];
};

export function stage(row: State, actor: PurchaseActor) {
  const { principal, preparer, approver } = actor;
  const fact = (action: PurchaseAction) =>
    row.decisions.find((d) => d.action === action);
  const approved = fact('APPROVE');
  const cancellation = fact('CANCEL_REQUEST');
  const requester = row.requester_id === principal;
  const actions: PurchaseAction[] = [];
  let status = 'Requested';
  if (fact('RECEIVE')) status = 'Received';
  else if (fact('CANCEL')) status = 'Cancelled';
  else if (fact('WITHDRAW')) status = 'Withdrawn';
  else if (fact('REJECT')) status = 'Rejected';
  else if (cancellation) {
    status = 'Cancellation requested';
    if (
      approver &&
      cancellation.actor_id !== principal &&
      !requester &&
      row.order?.issuer_id !== principal
    )
      actions.push('CANCEL');
  } else if (row.order) {
    status = 'Issued';
    if (preparer && approved) {
      if (
        !requester &&
        row.order.issuer_id !== principal &&
        approved.actor_id !== principal
      )
        actions.push('RECEIVE');
      actions.push('CANCEL_REQUEST');
    }
  } else if (approved) {
    status = 'Approved';
    if (preparer && approved.actor_id !== principal) actions.push('ISSUE');
  } else {
    if (requester && preparer) actions.push('WITHDRAW');
    if (!requester && approver) actions.push('APPROVE', 'REJECT');
  }
  return {
    actions,
    status,
    reason: (
      fact('REJECT') ??
      fact('WITHDRAW') ??
      fact('CANCEL') ??
      cancellation
    )?.reason,
  };
}

export function exactTotal(
  lines: Pick<procurement_lines, 'amount' | 'quantity' | 'supplier_id'>[],
  currency: string,
) {
  const digits = currencyMinorUnits(currency);
  if (
    !lines.length ||
    lines.length > 50 ||
    lines.some(
      (l) =>
        l.amount.decimalPlaces() > digits ||
        l.supplier_id !== lines[0].supplier_id,
    )
  )
    throw new ConflictException('Incomplete or inconsistent request');
  // At most 50 * 9999 units times numeric(14,4): no more than 20 significant digits.
  return lines
    .reduce(
      (sum, l) => sum.plus(l.amount.mul(l.quantity)),
      new Prisma.Decimal(0),
    )
    .toFixed(digits);
}

async function issue(
  tx: Prisma.TransactionClient,
  { scope, principal }: PurchaseActor,
  row: { lines: procurement_lines[]; currency: string; id: string },
) {
  const total = exactTotal(row.lines, row.currency);
  const { supplier_id, supplier_name } = row.lines[0];
  const [supplier] = await tx.suppliers.findMany({
    where: {
      ...scope,
      id: supplier_id,
      is_active: true,
      ended_at: null,
      approved_revision: { not: null },
    },
    select: { id: true },
    take: 1,
  });
  if (!supplier) throw new ConflictException('Supplier unavailable');
  const previous = await tx.procurement_orders.findFirst({
    where: scope,
    orderBy: { number: 'desc' },
    select: { number: true },
  });
  return tx.procurement_orders.create({
    data: {
      ...scope,
      request_id: row.id,
      supplier_id,
      supplier_name,
      issuer_id: principal,
      number: (previous?.number ?? 0) + 1,
      currency: row.currency,
      total,
    },
    select: { id: true },
  });
}

export async function decidePurchase(
  tx: Prisma.TransactionClient,
  named: NamedApproverService,
  actor: PurchaseActor,
  dto: PurchaseDecisionDto,
) {
  const { principal, scope } = actor;
  const { intent_id, request_id, action, reason } = dto;
  const approval = ['APPROVE', 'REJECT', 'CANCEL'].includes(action);
  await authorize(tx, actor, 'purchase', approval);
  // Same lock as procurement_stage_check, before the read's statement snapshot.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('procurement:' || ${scope.organization_id}::uuid::text, 0))`;
  const row = await tx.procurement_requests.findFirst({
    where: { ...scope, id: request_id },
    include: {
      decisions: { where: scope, take: 7 },
      order: true,
      lines: { where: scope, orderBy: { position: 'asc' }, take: 51 },
    },
  });
  if (!row) throw new NotFoundException();
  // Both header and lines are insert-only. An append advances the version.
  if (row.lines.length !== dto.reviewed_lines)
    throw new ConflictException('Purchase lines changed');
  const proposal = row.decisions.find((d) => d.action === 'CANCEL_REQUEST');
  if (approval)
    await named.requireNamedApproverForWork(
      scope.organization_id,
      'FINANCE_PURCHASE_ORDER',
      principal,
      action === 'CANCEL' && proposal
        ? [proposal.actor_id, row.requester_id]
        : [row.requester_id],
      tx,
    );
  const prior = await tx.procurement_decisions.findFirst({
    where: { ...scope, intent_id },
  });
  if (prior) {
    if (
      prior.request_id !== request_id ||
      prior.actor_id !== principal ||
      prior.action !== action ||
      prior.reason !== reason ||
      (action === 'ISSUE'
        ? !!dto.order_id
        : prior.order_id !== (dto.order_id ?? null))
    )
      throw new ConflictException('Intent already used');
    return { request_id };
  }
  const approver = row.decisions.find((d) => d.action === 'APPROVE')?.actor_id;
  if (
    (action === 'WITHDRAW' && principal !== row.requester_id) ||
    (action === 'ISSUE' && approver === principal) ||
    (action === 'RECEIVE' &&
      [row.requester_id, approver, row.order?.issuer_id].includes(principal))
  )
    throw new ForbiddenException();
  if (
    !stage(row, actor).actions.includes(action) ||
    (row.order?.id ?? null) !== (dto.order_id ?? null)
  )
    throw new ConflictException('Purchase stage changed');
  const order = action === 'ISSUE' ? await issue(tx, actor, row) : row.order;
  await tx.procurement_decisions.create({
    data: {
      ...scope,
      actor_id: principal,
      requester_id: row.requester_id,
      request_id,
      action,
      reason,
      intent_id,
      order_id: order?.id,
    },
  });
  return { request_id };
}
