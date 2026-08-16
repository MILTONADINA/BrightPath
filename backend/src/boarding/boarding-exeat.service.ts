import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertMessBillBounds } from './boarding-range-validation';
import { createExeatRequest } from './boarding-exeat-create.helper';
import {
  deriveMessBillPaymentStatus,
  updateMessBillWithDerivedState,
} from './mess-bill-payment-state';
import {
  ExeatListQuery,
  listExeatRequests,
  listMessBills,
  MessBillListQuery,
} from './boarding-operational-list.helper';

@Injectable()
export class BoardingExeatService {
  constructor(private prisma: PrismaService) {}

  // ========== EXEAT REQUESTS ==========
  async createExeatRequest(
    data: Prisma.exeat_requestsUncheckedCreateInput,
    callerSub?: string,
    callerRoles?: string[],
  ) {
    return createExeatRequest(this.prisma, data, callerSub, callerRoles);
  }

  async findExeatRequests(tenantId: string, filters?: ExeatListQuery) {
    // This endpoint feeds the operational exeat roster. Student soft-delete
    // retains exeat history, so without the relation guard a withdrawn student's
    // pending/approved request remains actionable and their PII stays on the UI.
    return listExeatRequests(this.prisma, tenantId, filters);
  }

  // TOCTOU sweep (mirrors leave-requests): keep the NotFound check, then
  // compare-and-set the status via a guarded updateMany keyed on the valid
  // source state. count===0 => another request transitioned it between read and
  // write -> 409 (no double-approve / double-return).
  async approveExeatRequest(id: string, tenantId: string, approverId: string) {
    const request = await this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students: { deleted_at: null } },
    });
    if (!request) throw new NotFoundException('Exeat request not found');
    const transitioned = await this.prisma.exeat_requests.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: 'pending',
        students: { deleted_at: null },
      },
      data: {
        status: 'approved',
        approved_by: approverId,
        approved_at: new Date(),
      },
    });
    if (transitioned.count === 0)
      throw new ConflictException('Request is no longer pending');
    return this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId },
    });
  }

  async rejectExeatRequest(id: string, tenantId: string, reason: string) {
    const request = await this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students: { deleted_at: null } },
    });
    if (!request) throw new NotFoundException('Exeat request not found');
    const transitioned = await this.prisma.exeat_requests.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: 'pending',
        students: { deleted_at: null },
      },
      data: { status: 'rejected', rejection_reason: reason },
    });
    if (transitioned.count === 0)
      throw new ConflictException('Request is no longer pending');
    return this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId },
    });
  }

  async recordExeatReturn(id: string, tenantId: string) {
    const request = await this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!request) throw new NotFoundException('Exeat request not found');
    const transitioned = await this.prisma.exeat_requests.updateMany({
      where: { id, tenant_id: tenantId, status: 'approved' },
      data: { status: 'returned', sign_in_time: new Date() },
    });
    if (transitioned.count === 0)
      throw new ConflictException('Exeat was not approved');
    return this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId },
    });
  }

  // ========== MESS BILLS ==========
  async createMessBill(data: Prisma.mess_billsUncheckedCreateInput) {
    assertMessBillBounds(data);
    // Tenant guard: scope the client FK hostel_allocation_id (a tenant-A caller
    // must not bill a tenant-B allocation, later leaked via the include).
    const allocation = await this.prisma.hostel_allocations.findFirst({
      where: { id: data.hostel_allocation_id, tenant_id: data.tenant_id },
      select: { id: true },
    });
    if (!allocation) throw new NotFoundException('Hostel allocation not found');
    return this.prisma.mess_bills.create({
      data: {
        ...data,
        payment_status: deriveMessBillPaymentStatus(
          data.total_amount,
          data.amount_paid,
        ),
      },
    });
  }

  async findMessBills(tenantId: string, filters?: MessBillListQuery) {
    return listMessBills(this.prisma, tenantId, filters);
  }

  async updateMessBill(
    id: string,
    data: Prisma.mess_billsUncheckedUpdateInput,
    tenantId: string,
  ) {
    if (!tenantId) throw new NotFoundException('Tenant context required');
    const existing = await this.prisma.mess_bills.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Mess bill not found');
    assertMessBillBounds({
      total_amount: data.total_amount ?? existing.total_amount,
      amount_paid: data.amount_paid ?? existing.amount_paid,
    }); // R63: amount_paid<=total on UPDATE too // prettier-ignore
    return updateMessBillWithDerivedState(
      this.prisma,
      id,
      tenantId,
      data,
      existing,
    );
  }
}
