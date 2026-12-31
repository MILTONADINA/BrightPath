import { ConflictException } from '@nestjs/common';
import { Prisma, type procurement_lines } from '@prisma/client';
import type { PurchaseBoardDto, PurchasePageQueryDto } from './purchases.dto';

export interface PurchaseActor {
  scope: { tenant_id: string; organization_id: string };
  principal: string;
  preparer: boolean;
}

export function policies(
  db: Prisma.TransactionClient,
  { scope }: PurchaseActor,
  currency?: string,
) {
  return db.finance_approval_policies.findMany({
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
  });
}

const SIZE = 20;
export async function purchaseBoard(
  db: Prisma.TransactionClient,
  actor: PurchaseActor,
  query: PurchasePageQueryDto,
  readLines: (ids: string[]) => Promise<procurement_lines[]>,
): Promise<PurchaseBoardDto> {
  const { scope, principal, preparer } = actor;
  const [suppliers, currencies, requests] = await Promise.all([
    db.suppliers.findMany({
      where: { ...scope, is_active: true },
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: query.supplierPage * SIZE,
      take: SIZE + 1,
    }),
    policies(db, actor),
    db.procurement_requests.findMany({
      where: scope,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip: query.page * SIZE,
      take: SIZE + 1,
      include: { decisions: { where: scope, take: 2 } },
    }),
  ]);
  if (currencies.length > 100)
    throw new ConflictException('Currency picker limit exceeded');
  const lines = await readLines(requests.slice(0, SIZE).map((row) => row.id));
  if (lines.length > SIZE * 50)
    throw new ConflictException('Invalid line count');
  return {
    preparer,
    suppliers: suppliers.slice(0, SIZE),
    currencies: currencies.map((c) => c.currency),
    moreSuppliers: suppliers.length > SIZE,
    moreRequests: requests.length > SIZE,
    requests: requests.slice(0, SIZE).map((request) => {
      const row = {
        ...request,
        lines: lines.filter((line) => line.request_id === request.id),
      };
      if (!row.lines.length)
        throw new ConflictException('Incomplete purchase request');
      const approved = row.decisions.find((d) => d.action === 'APPROVE');
      const received = row.decisions.some((d) => d.action === 'RECEIVE');
      const independent = principal !== row.requester_id;
      // At most 50 * 9999 units times numeric(14,4): <=20 significant digits.
      const total = row.lines.reduce(
        (sum, line) => sum.plus(line.amount.mul(line.quantity)),
        new Prisma.Decimal(0),
      );
      return {
        request_id: row.id,
        currency: row.currency,
        total: total.toFixed(),
        status: received ? 'Received' : approved ? 'Approved' : 'Requested',
        canApprove: independent && !preparer && !approved && !received,
        canReceive:
          independent &&
          preparer &&
          !!approved &&
          approved.actor_id !== principal &&
          !received,
        lines: row.lines.map(
          ({ supplier_id, supplier_name, description, quantity, amount }) => ({
            supplier_id,
            supplier_name,
            description,
            quantity,
            amount: amount.toFixed(),
          }),
        ),
      };
    }),
  };
}
