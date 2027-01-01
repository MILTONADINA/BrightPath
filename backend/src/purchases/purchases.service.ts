import {
  ConflictException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { currencyMinorUnits } from '../staff/payroll/payroll-money';
import {
  authorize,
  refusedWhole,
  type PurchaseActor,
} from './purchase-access.helper';
import { purchaseBoard } from './purchase-board.helper';
import { changeCurrency, policies } from './purchase-currency.helper';
import { decidePurchase, exactTotal } from './purchase-stages.helper';
import { changeSupplier, supplierPage } from './supplier-lifecycle.helper';
import type {
  SupplierChangeDto,
  CurrencyChangeDto,
} from './purchasing-setup.dto';
import type {
  KeysetDto,
  PurchaseDecisionDto,
  PurchaseDecisionResultDto,
  PurchasePageQueryDto,
  PurchaseSubmitDto,
} from './purchases.dto';

@Injectable()
export class PurchasesService {
  constructor(
    private readonly db: PrismaService,
    private readonly named: NamedApproverService,
  ) {}

  board(actor: PurchaseActor, query: PurchasePageQueryDto) {
    return purchaseBoard(this.db, actor, query, (ids) =>
      this.db.procurement_lines.findMany({
        where: { ...actor.scope, request_id: { in: ids } },
        orderBy: [{ request_id: 'asc' }, { position: 'asc' }],
        take: query.limit * 50 + 1,
      }),
    );
  }

  suppliers(actor: PurchaseActor, query: KeysetDto) {
    return supplierPage(this.db, actor, query);
  }

  supplier(actor: PurchaseActor, dto: SupplierChangeDto) {
    return refusedWhole(() =>
      this.db.$transaction((tx) => changeSupplier(tx, this.named, actor, dto)),
    );
  }

  currency(actor: PurchaseActor, dto: CurrencyChangeDto) {
    return refusedWhole(() =>
      this.db.$transaction((tx) => changeCurrency(tx, this.named, actor, dto)),
    );
  }

  submit(actor: PurchaseActor, dto: PurchaseSubmitDto) {
    return refusedWhole(async () => this.draft(actor, dto));
  }

  private draft(actor: PurchaseActor, dto: PurchaseSubmitDto) {
    const { scope, principal } = actor;
    const { currency, intent_id } = dto;
    const digits = currencyMinorUnits(currency);
    if (
      dto.lines.some(
        (line) =>
          line.supplier_id !== dto.lines[0].supplier_id ||
          (line.amount.split('.')[1]?.length ?? 0) > digits,
      )
    )
      throw new BadRequestException(
        'One supplier and exact currency precision required',
      );
    return this.db.$transaction(async (tx) => {
      await authorize(tx, actor, 'purchase', false);
      const prior = await tx.procurement_requests.findFirst({
        where: { ...scope, intent_id },
        include: {
          lines: { where: scope, orderBy: { position: 'asc' }, take: 50 },
        },
      });
      if (prior) {
        if (
          prior.requester_id !== principal ||
          prior.currency !== currency ||
          prior.lines.length !== dto.lines.length ||
          prior.lines.some((line, index) => {
            const input = dto.lines[index];
            return (
              input.description !== line.description ||
              input.quantity !== line.quantity ||
              input.supplier_id !== line.supplier_id ||
              !line.amount.equals(input.amount)
            );
          })
        )
          throw new ConflictException('Intent already used');
        return { request_id: prior.id };
      }
      const [policy] = await policies(tx, actor, currency);
      if (!policy)
        throw new ConflictException({
          code: 'PURCHASE_CURRENCY_UNPUBLISHED',
          message: 'Publish a school currency policy first',
        });
      const ids = [...new Set(dto.lines.map((line) => line.supplier_id))];
      const suppliers = await tx.suppliers.findMany({
        where: {
          ...scope,
          id: { in: ids },
          is_active: true,
          approved_revision: { not: null },
          ended_at: null,
        },
        select: { id: true, name: true },
        take: 50,
      });
      const names = new Map(suppliers.map((s) => [s.id, s.name]));
      const lines = dto.lines.map((line, position) => {
        const supplier_name = names.get(line.supplier_id);
        if (!supplier_name) throw new NotFoundException();
        return {
          position,
          supplier_name,
          supplier_id: line.supplier_id,
          quantity: line.quantity,
          amount: line.amount,
          description: line.description,
        };
      });
      const row = await tx.procurement_requests.create({
        data: {
          ...scope,
          requester_id: principal,
          ...policy,
          intent_id,
          lines: { create: lines },
        },
        select: { id: true },
      });
      return { request_id: row.id };
    });
  }

  decide(
    actor: PurchaseActor,
    dto: PurchaseDecisionDto,
  ): Promise<PurchaseDecisionResultDto> {
    return refusedWhole(() => this.decided(actor, dto));
  }

  private decided(actor: PurchaseActor, dto: PurchaseDecisionDto) {
    return this.db.$transaction(async (tx) => {
      const result = await decidePurchase(tx, this.named, actor, dto);
      if (dto.action !== 'ISSUE') return result;

      // First issue and retries read the same immutable order, never a live
      // supplier or a recalculation using a newer currency policy.
      const where = { ...actor.scope, request_id: result.request_id };
      const header = await tx.procurement_orders.findFirstOrThrow({ where });
      const {
        id: order_id,
        number,
        currency,
        supplier_id,
        supplier_name,
      } = header;
      const copied = await tx.procurement_order_lines.findMany({
        where: { ...where, order_id },
        orderBy: { position: 'asc' },
        take: 51,
      });
      const items = copied.map(({ description, quantity, amount }) => ({
        supplier_id,
        supplier_name,
        description,
        quantity,
        amount,
      }));
      const digits = currencyMinorUnits(currency);
      const total = header.total.toFixed(digits);
      if (!header.total.equals(exactTotal(items, currency)))
        throw new ConflictException('Inconsistent order');
      const lines = items.map((item) => ({
        ...item,
        amount: item.amount.toFixed(digits),
      }));
      return { ...result, order: { order_id, number, currency, total, lines } };
    });
  }
}
