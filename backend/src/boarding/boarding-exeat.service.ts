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
  createMessBillInScope,
  updateMessBillWithDerivedState,
} from './mess-bill-payment-state';
import {
  ExeatListQuery,
  listExeatRequests,
  listMessBills,
  MessBillListQuery,
} from './boarding-operational-list.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingMessBillWhere,
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

@Injectable()
export class BoardingExeatService {
  constructor(private prisma: PrismaService) {}

  // ========== EXEAT REQUESTS ==========
  async createExeatRequest(
    data: Prisma.exeat_requestsUncheckedCreateInput,
    callerSub?: string,
    callerRoles?: string[],
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return createExeatRequest(this.prisma, data, callerSub, callerRoles, scope);
  }

  async findExeatRequests(
    tenantId: string,
    filters?: ExeatListQuery,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    // This endpoint feeds the operational exeat roster. Student soft-delete
    // retains exeat history, so without the relation guard a withdrawn student's
    // pending/approved request remains actionable and their PII stays on the UI.
    return listExeatRequests(this.prisma, tenantId, filters, scope);
  }

  // TOCTOU sweep (mirrors leave-requests): keep the NotFound check, then
  // compare-and-set the status via a guarded updateMany keyed on the valid
  // source state. count===0 => another request transitioned it between read and
  // write -> 409 (no double-approve / double-return).
  async approveExeatRequest(
    id: string,
    tenantId: string,
    approverId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const students = boardingStudentWhere(tenantId, scope);
    const request = await this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
    });
    if (!request) throw new NotFoundException('Exeat request not found');
    const transitioned = await this.prisma.exeat_requests.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: 'pending',
        students,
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
      where: { id, tenant_id: tenantId, students },
    });
  }

  async rejectExeatRequest(
    id: string,
    tenantId: string,
    reason: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const students = boardingStudentWhere(tenantId, scope);
    const request = await this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
    });
    if (!request) throw new NotFoundException('Exeat request not found');
    const transitioned = await this.prisma.exeat_requests.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: 'pending',
        students,
      },
      data: { status: 'rejected', rejection_reason: reason },
    });
    if (transitioned.count === 0)
      throw new ConflictException('Request is no longer pending');
    return this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
    });
  }

  async recordExeatReturn(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const students = boardingStudentWhere(tenantId, scope);
    const request = await this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
    });
    if (!request) throw new NotFoundException('Exeat request not found');
    const transitioned = await this.prisma.exeat_requests.updateMany({
      where: { id, tenant_id: tenantId, status: 'approved', students },
      data: { status: 'returned', sign_in_time: new Date() },
    });
    if (transitioned.count === 0)
      throw new ConflictException('Exeat was not approved');
    return this.prisma.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
    });
  }

  // ========== MESS BILLS ==========
  async createMessBill(
    data: Prisma.mess_billsUncheckedCreateInput,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return createMessBillInScope(this.prisma, data, scope);
  }

  async findMessBills(
    tenantId: string,
    filters?: MessBillListQuery,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return listMessBills(this.prisma, tenantId, filters, scope);
  }

  async updateMessBill(
    id: string,
    data: Prisma.mess_billsUncheckedUpdateInput,
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    if (!tenantId) throw new NotFoundException('Tenant context required');
    const existing = await this.prisma.mess_bills.findFirst({
      where: { id, ...boardingMessBillWhere(tenantId, scope) },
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
      scope,
    );
  }
}
