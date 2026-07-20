import {
  Injectable,
  ForbiddenException,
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
  findRecentDuplicateRequisition,
  toReqDto,
} from './finance-procurement.helpers';

const n = (v: unknown) => Number(v ?? 0);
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
  async stats(userId: string) {
    const t = await this.tenant(userId);
    const empty = {
      pendingRequisitions: 0,
      approvedRequisitions: 0,
      activePOs: 0,
      suppliers: 0,
    };
    if (!t) return empty;
    const [pending, approved, activePOs, suppliers] = await Promise.all([
      this.prisma.purchase_requisitions.count({
        where: { tenant_id: t, status: 'pending' },
      }),
      this.prisma.purchase_requisitions.count({
        where: { tenant_id: t, status: 'approved' },
      }),
      this.prisma.purchase_orders.count({
        where: { tenant_id: t, status: { in: ['pending', 'processing'] } },
      }),
      this.prisma.suppliers.count({ where: { tenant_id: t, is_active: true } }),
    ]);
    return {
      pendingRequisitions: pending,
      approvedRequisitions: approved,
      activePOs,
      suppliers,
    };
  }
  async listRequisitions(userId: string, limit = 20) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.purchase_requisitions.findMany({
      where: { tenant_id: t },
      take: Math.min(Math.max(limit, 1), 200),
      orderBy: { created_at: 'desc' },
    });
    return rows.map((r) => toReqDto(r));
  }

  async createRequisition(userId: string, dto: CreateRequisitionDto) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const dup = await findRecentDuplicateRequisition(
      this.prisma,
      t,
      userId,
      dto,
    );
    if (dup) return toReqDto(dup);
    const row = await this.prisma.purchase_requisitions.create({
      data: {
        tenant_id: t,
        title: dto.title,
        category: dto.category,
        description: dto.description ?? null,
        estimated_cost: dto.estimated_cost,
        priority: dto.priority,
        status: 'pending',
        requested_by: userId,
      },
    });
    return toReqDto(row);
  }

  async updateRequisitionStatus(
    userId: string,
    id: string,
    dto: UpdateRequisitionDto,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    // Read the current status first to enforce the state machine (a bare
    // updateMany would let a terminal requisition be re-approved / reverted).
    const current = await this.prisma.purchase_requisitions.findFirst({
      where: { id, tenant_id: t },
      select: { status: true, requested_by: true },
    });
    if (!current) throw new NotFoundException('Requisition not found');
    const from = current.status ?? 'pending';
    assertRequisitionTransition(from, dto.status);
    // R66: SoD — the requester must not approve their OWN requisition.
    if (dto.status === 'approved' && current.requested_by === userId)
      throw new ForbiddenException('You cannot approve your own requisition');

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
      where: { id, tenant_id: t, status: from },
      data,
    });
    if (count === 0)
      throw new ConflictException('Requisition status changed concurrently');
    const row = await this.prisma.purchase_requisitions.findFirst({
      where: { id, tenant_id: t },
    });
    if (!row) throw new NotFoundException('Requisition not found');
    return toReqDto(row);
  }

  async listOrders(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.purchase_orders.findMany({
      where: { tenant_id: t },
      take: 200,
      orderBy: { created_at: 'desc' },
    });
    // purchase_orders carries only a scalar supplier_id (no @relation), so the
    // supplier name is resolved here so the portal's `po.suppliers?.name` reads.
    const ids = [
      ...new Set(
        rows.map((o) => o.supplier_id).filter((id): id is string => !!id),
      ),
    ];
    const names = new Map<string, string>();
    if (ids.length) {
      const sups = await this.prisma.suppliers.findMany({
        // prisma-scan-allow-unbounded: bounded by `id: { in: ids }`, derived
        // from `rows` already capped at take:200 — at most 200 supplier names.
        // A blanket take would risk dropping a name (blank supplier cell).
        where: { id: { in: ids }, tenant_id: t },
        select: { id: true, name: true },
      });
      for (const s of sups) names.set(s.id, s.name);
    }
    return rows.map((o) => ({
      id: o.id,
      tenant_id: o.tenant_id,
      po_number: o.po_number,
      supplier_id: o.supplier_id ?? null,
      total_amount: n(o.total_amount),
      status: o.status ?? 'pending',
      order_date: o.order_date,
      expected_delivery: o.expected_delivery ?? null,
      suppliers: o.supplier_id
        ? { name: names.get(o.supplier_id) ?? null }
        : null,
    }));
  }

  async listSuppliers(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.suppliers.findMany({
      where: { tenant_id: t },
      take: 500,
      orderBy: { name: 'asc' },
    });
    return rows.map((s) => ({
      id: s.id,
      tenant_id: s.tenant_id,
      name: s.name,
      category: s.category ?? null,
      contact_email: s.contact_email ?? null,
      contact_phone: s.contact_phone ?? null,
      rating: s.rating != null ? n(s.rating) : null,
      is_active: s.is_active ?? true,
    }));
  }
}
