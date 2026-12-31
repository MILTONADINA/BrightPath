import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { lockApproverSchool } from '../approver-grants/approver-grants-clock.helper';
import {
  type PurchaseActor,
  policies,
  purchaseBoard,
} from './purchase-board.helper';
import type {
  PurchaseDecisionDto,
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
        take: 1001, // 20 immutable requests x 50 positions plus overflow sentinel
      }),
    );
  }

  submit(actor: PurchaseActor, dto: PurchaseSubmitDto) {
    if (!actor.preparer) throw new ForbiddenException();
    const { scope, principal } = actor;
    const { currency, intent_id } = dto;
    return this.db.$transaction(async (tx) => {
      await lockApproverSchool(tx, scope.tenant_id, scope.organization_id);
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
        where: { ...scope, id: { in: ids }, is_active: true },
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
          currency,
          policy_id: policy.id,
          intent_id,
          lines: { create: lines },
        },
        select: { id: true },
      });
      return { request_id: row.id };
    });
  }

  decide(actor: PurchaseActor, dto: PurchaseDecisionDto) {
    const { scope, principal, preparer } = actor;
    const { intent_id, action, request_id, reason } = dto;
    const approve = action === 'APPROVE';
    if (preparer === approve) throw new ForbiddenException();
    return this.db.$transaction(async (tx) => {
      // All stage writers and grant changes serialize on the same school lock.
      await lockApproverSchool(tx, scope.tenant_id, scope.organization_id);
      const row = await tx.procurement_requests.findFirst({
        where: { ...scope, id: request_id },
        include: { decisions: { where: scope, take: 2 } },
      });
      if (!row) throw new NotFoundException();
      if (row.requester_id === principal) throw new ForbiddenException();
      if (approve)
        await this.named.requireNamedApproverForWork(
          scope.organization_id,
          'FINANCE_PURCHASE_ORDER',
          principal,
          [row.requester_id],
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
          prior.reason !== reason
        )
          throw new ConflictException('Intent already used');
        return { request_id };
      }
      if (row.decisions.some((d) => d.actor_id === principal))
        throw new ForbiddenException();
      if (
        approve
          ? row.decisions.length !== 0
          : row.decisions.length !== 1 || row.decisions[0].action !== 'APPROVE'
      ) {
        throw new ConflictException('Purchase stage changed');
      }
      await tx.procurement_decisions.create({
        data: {
          ...scope,
          actor_id: principal,
          requester_id: row.requester_id,
          request_id,
          action,
          reason,
          intent_id,
        },
      });
      return { request_id };
    });
  }
}
