import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateRequisitionDto,
  UpdateRequisitionDto,
} from './dto/requisition.dto';
import {
  assertRequisitionTransition,
  presentRequisitions,
} from './finance-procurement.helpers';
import {
  procurementStats,
  EMPTY_PROCUREMENT_STATS,
} from './finance-procurement-analytics.helper';
import { createRequisitionSerialized } from './requisition-create.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  procurementOrganizationWhere,
  resolveProcurementCreateOrganization,
} from './procurement-organization-scope.helper';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { PURCHASE_REQUISITIONS_UNAPPLIED_OMIT } from './procurement-applied-schema.helper';
import { emptyCursorPage } from '../common/keyset-pagination.helper';
import {
  listCompletePurchaseOrders,
  listCompleteSuppliers,
  listRequisitionPage,
} from './procurement-list.helper';
import { financeForbidden } from './finance-refusal';

/** Procurement: requisitions (CRUD-lite), purchase orders, suppliers, stats. */
@Injectable()
export class FinanceProcurementService {
  constructor(private readonly prisma: PrismaService) {}
  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }
  async stats(userId: string, actorScope?: ActorOrganizationScope) {
    const t = await this.tenant(userId);
    if (!t) return EMPTY_PROCUREMENT_STATS;
    return procurementStats(this.prisma, t, actorScope);
  }
  async listRequisitions(
    userId: string,
    limit = 20,
    actorScope?: ActorOrganizationScope,
    after?: string,
  ) {
    const t = await this.tenant(userId);
    if (!t) return emptyCursorPage(Math.min(Math.max(limit, 1), 100));
    return listRequisitionPage(this.prisma, t, limit, after, actorScope);
  }

  async createRequisition(
    userId: string,
    dto: CreateRequisitionDto,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    const [organizationId, currency] = await Promise.all([
      resolveProcurementCreateOrganization(
        this.prisma,
        t,
        dto.organization_id,
        actorScope,
      ),
      resolveTenantCurrency(this.prisma, t),
    ]);
    return createRequisitionSerialized(
      this.prisma,
      t,
      userId,
      dto,
      organizationId,
      currency,
    );
  }

  async updateRequisitionStatus(
    userId: string,
    id: string,
    dto: UpdateRequisitionDto,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    // Read the current status first to enforce the state machine (a bare
    // updateMany would let a terminal requisition be re-approved / reverted).
    const current = await this.prisma.purchase_requisitions.findFirst({
      where: {
        id,
        tenant_id: t,
        ...procurementOrganizationWhere(actorScope),
      },
      select: {
        status: true,
        requested_by: true,
        approved_by: true,
        approved_at: true,
      },
    });
    if (!current) throw new NotFoundException('Requisition not found');
    const from = current.status ?? 'pending';
    assertRequisitionTransition(from, dto.status);
    // R66: SoD — the requester must not approve their OWN requisition.
    if (dto.status === 'approved' && current.requested_by === userId)
      throw financeForbidden('You cannot approve your own requisition');
    if (
      ['processing', 'completed'].includes(dto.status) &&
      (!current.approved_by || !current.approved_at)
    ) {
      throw new ConflictException(
        'Requisition is missing immutable approval evidence',
      );
    }

    const data: Record<string, unknown> = {
      status: dto.status,
      updated_at: new Date(),
    };
    // Only stamp the approver when transitioning INTO approved from a
    // non-approved status (a re-stamp is already rejected above).
    if (dto.status === 'approved' && from !== 'approved') {
      data.approved_by = userId;
      data.approved_at = new Date();
    }
    // Compare-and-set on the read status so two concurrent PATCHes can't both
    // pass the transition guard and clobber each other (approve vs reject) —
    // count===0 means the status changed under us (mirror reviewTransferRequest).
    const { count } = await this.prisma.purchase_requisitions.updateMany({
      where: {
        id,
        tenant_id: t,
        status: from,
        ...procurementOrganizationWhere(actorScope),
      },
      data,
    });
    if (count === 0)
      throw new ConflictException('Requisition status changed concurrently');
    const row = await this.prisma.purchase_requisitions.findFirst({
      where: {
        id,
        tenant_id: t,
        ...procurementOrganizationWhere(actorScope),
      },
      omit: PURCHASE_REQUISITIONS_UNAPPLIED_OMIT,
    });
    if (!row) throw new NotFoundException('Requisition not found');
    return (await presentRequisitions(this.prisma, t, [row], actorScope))[0];
  }

  async listOrders(userId: string, actorScope?: ActorOrganizationScope) {
    const t = await this.tenant(userId);
    if (!t) return [];
    return listCompletePurchaseOrders(this.prisma, t, actorScope);
  }

  async listSuppliers(userId: string, actorScope?: ActorOrganizationScope) {
    const t = await this.tenant(userId);
    if (!t) return [];
    return listCompleteSuppliers(this.prisma, t, actorScope);
  }
}
