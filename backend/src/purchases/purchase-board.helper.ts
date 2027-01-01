import { ConflictException } from '@nestjs/common';
import type { Prisma, procurement_lines } from '@prisma/client';
import { SUPPORTED_ISO_4217_CURRENCIES } from '../common/iso-currency';
import { currencyMinorUnits } from '../staff/payroll/payroll-money';
import { keyset, type PurchaseActor } from './purchase-access.helper';
import { policies } from './purchase-currency.helper';
import { exactTotal, stage } from './purchase-stages.helper';
import type { PurchaseBoardDto, PurchasePageQueryDto } from './purchases.dto';

export async function purchaseBoard(
  db: Prisma.TransactionClient,
  actor: PurchaseActor,
  query: PurchasePageQueryDto,
  loadLines: (ids: string[]) => Promise<procurement_lines[]>,
): Promise<PurchaseBoardDto> {
  const { scope, preparer } = actor;
  const { limit } = query;
  const requests = keyset(actor, 'GET /finance/purchases', query.cursor, limit);
  const picker = keyset(
    actor,
    'purchase suppliers',
    query.supplierCursor,
    limit,
  );
  const pending = keyset(
    actor,
    'purchase proposals',
    query.policyCursor,
    limit,
  );
  const [suppliers, available, rows, proposals] = await Promise.all([
    db.suppliers.findMany({
      where: {
        ...picker.where,
        is_active: true,
        approved_revision: { not: null },
        ended_at: null,
      },
      select: { id: true, name: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    }),
    policies(db, actor),
    db.procurement_requests.findMany({
      where: requests.where,
      orderBy: { id: 'asc' },
      take: limit + 1,
      include: { decisions: { where: scope, take: 7 }, order: true },
    }),
    db.procurement_currencies.findMany({
      where: {
        ...pending.where,
        proposal_id: null,
        publications: { none: scope },
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    }),
  ]);
  const shown = proposals.slice(0, limit);
  // The newest proposal of each currency shown; an older one is not offered.
  const newest = new Set(
    shown.length
      ? (
          await db.procurement_currencies.findMany({
            where: {
              ...scope,
              proposal_id: null,
              currency: { in: [...new Set(shown.map((p) => p.currency))] },
            },
            orderBy: [
              { currency: 'asc' },
              { created_at: 'desc' },
              { id: 'desc' },
            ],
            distinct: ['currency'],
            select: { id: true },
            take: shown.length,
          })
        ).map((p) => p.id)
      : [],
  );
  const records = rows.slice(0, limit);
  const lines = await loadLines(records.map((row) => row.id));
  if (lines.length > limit * 50)
    throw new ConflictException('Invalid line count');
  return {
    preparer,
    pagination: 'LIVE_KEYSET',
    next_cursor: requests.next(rows),
    supplierCursor: picker.next(suppliers),
    policyCursor: pending.next(proposals),
    suppliers: suppliers.slice(0, limit),
    currencies: [...new Set(available.map((row) => row.currency))].sort(),
    currencyOptions: SUPPORTED_ISO_4217_CURRENCIES,
    proposals: shown.map(({ id, currency, reason, actor_id }) => ({
      id,
      currency,
      reason,
      canPublish:
        actor.approver && actor.principal !== actor_id && newest.has(id),
    })),
    requests: records.map((row) => {
      const items = lines.filter((line) => line.request_id === row.id);
      const { actions, status, reason } = stage(row, actor);
      const digits = currencyMinorUnits(row.currency);
      return {
        request_id: row.id,
        reviewed_lines: items.length,
        currency: row.currency,
        status,
        actions,
        reason,
        total: exactTotal(items, row.currency),
        order_id: row.order?.id,
        number: row.order?.number,
        canApprove: actions.includes('APPROVE'),
        canReceive: actions.includes('RECEIVE'),
        lines: items.map(
          ({ supplier_id, supplier_name, description, quantity, amount }) => ({
            supplier_id,
            supplier_name,
            description,
            quantity,
            amount: amount.toFixed(digits),
          }),
        ),
      };
    }),
  };
}
