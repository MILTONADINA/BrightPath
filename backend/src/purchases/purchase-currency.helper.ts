import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { NamedApproverService } from '../approver-grants/named-approver.service';
import { authorize, type PurchaseActor } from './purchase-access.helper';
import type { CurrencyChangeDto } from './purchasing-setup.dto';

export async function policies(
  db: Prisma.TransactionClient,
  { scope }: PurchaseActor,
  currency?: string,
) {
  const [finance, purchasing] = await Promise.all([
    db.finance_approval_policies.findMany({
      where: {
        ...scope,
        currency,
        effective_from: { lte: new Date() },
        approval: { is: scope },
      },
      select: { currency: true, id: true },
      orderBy: [{ currency: 'asc' }, { version: 'desc' }],
      distinct: ['currency'],
      take: currency ? 1 : 101,
    }),
    db.procurement_currencies.findMany({
      where: { ...scope, currency, proposal_id: { not: null } },
      select: { currency: true, id: true },
      orderBy: [{ currency: 'asc' }, { created_at: 'desc' }, { id: 'desc' }],
      distinct: ['currency'],
      take: currency ? 1 : 101,
    }),
  ]);
  const rows = [
    ...purchasing.map((p) => ({
      currency: p.currency,
      purchasing_policy_id: p.id,
    })),
    ...finance.map((p) => ({ currency: p.currency, policy_id: p.id })),
  ];
  if (
    finance.length > 100 ||
    purchasing.length > 100 ||
    new Set(rows.map((p) => p.currency)).size > 100
  )
    throw new ConflictException('Currency picker limit exceeded');
  return rows;
}

export async function changeCurrency(
  tx: Prisma.TransactionClient,
  named: NamedApproverService,
  actor: PurchaseActor,
  dto: CurrencyChangeDto,
) {
  const { scope, principal } = actor;
  const { intent_id, reason, proposal_id } = dto;
  const publish = dto.action === 'PUBLISH';
  await authorize(tx, actor, 'purchase_currency', publish);
  if (publish !== !!proposal_id || publish === !!dto.currency)
    throw new BadRequestException();
  const prior = await tx.procurement_currencies.findFirst({
    where: { ...scope, intent_id },
  });
  if (prior) {
    if (
      prior.actor_id !== principal ||
      prior.reason !== reason ||
      prior.proposal_id !== (proposal_id ?? null) ||
      (!publish && prior.currency !== dto.currency)
    )
      throw new ConflictException('Intent already used');
    if (publish)
      await named.requireNamedApprover(
        scope.organization_id,
        'FINANCE_PURCHASE_ORDER',
        principal,
        tx,
      );
    return { id: prior.id };
  }
  let currency = dto.currency;
  if (proposal_id) {
    const proposal = await tx.procurement_currencies.findFirst({
      where: {
        ...scope,
        id: proposal_id,
        proposal_id: null,
        publications: { none: scope },
      },
    });
    if (!proposal) throw new NotFoundException();
    await named.requireNamedApproverForWork(
      scope.organization_id,
      'FINANCE_PURCHASE_ORDER',
      principal,
      [proposal.actor_id],
      tx,
    );
    // Only the newest proposal of a currency is published (same school lock).
    const newer = await tx.procurement_currencies.findFirst({
      where: {
        ...scope,
        currency: proposal.currency,
        proposal_id: null,
        OR: [
          { created_at: { gt: proposal.created_at } },
          { created_at: proposal.created_at, id: { gt: proposal.id } },
        ],
      },
      select: { id: true },
    });
    if (newer) throw new ConflictException('A newer proposal exists');
    currency = proposal.currency;
  }
  if (!currency) throw new BadRequestException();
  return tx.procurement_currencies.create({
    data: {
      ...scope,
      actor_id: principal,
      currency,
      proposal_id,
      reason,
      intent_id,
    },
    select: { id: true },
  });
}
