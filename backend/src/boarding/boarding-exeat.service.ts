import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertMessBillBounds } from './boarding-range-validation';
import { createExeatRequest } from './boarding-exeat-create.helper';
import {
  recordExeatReturnTransition,
  ReturnInput,
} from './boarding-exeat-return.helper';
import {
  DepartureInput,
  recordDeparture,
} from './boarding-exeat-departure.helper';
import {
  approveExeatWithCustodyCheck,
  recordCustodyReview,
  rejectExeatWithHistory,
} from './boarding-exeat-review.helper';
import {
  LeaveReviewInput,
  reopenLeaveForReview,
} from './boarding-leave-appeal.helper';
import { readLeaveCustodySnapshot } from './boarding-custody-snapshot.helper';
import type { LeaveDecisionIntent } from './boarding-leave-decision-intent.helper';
import {
  assertNoUnrecordedCollection,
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
    scope: ActorOrganizationScope,
    intent: LeaveDecisionIntent,
  ) {
    return approveExeatWithCustodyCheck(
      this.prisma,
      id,
      tenantId,
      approverId,
      scope,
      intent,
    );
  }

  async recordDeparture(
    id: string,
    tenantId: string,
    actorId: string,
    input: DepartureInput,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return recordDeparture(this.prisma, id, tenantId, actorId, input, scope);
  }

  async recordCustodyReview(
    id: string,
    tenantId: string,
    reason: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return recordCustodyReview(this.prisma, id, tenantId, reason, scope);
  }

  async readCustodySnapshot(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return readLeaveCustodySnapshot(this.prisma, id, tenantId, scope);
  }

  async reviewLeaveDecision(
    input: LeaveReviewInput,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return reopenLeaveForReview(this.prisma, input, scope);
  }

  async rejectExeatRequest(
    id: string,
    tenantId: string,
    actorId: string,
    reason: string,
    scope: ActorOrganizationScope,
    intent: LeaveDecisionIntent,
  ) {
    return rejectExeatWithHistory(
      this.prisma,
      id,
      tenantId,
      actorId,
      reason,
      scope,
      intent,
    );
  }

  async recordExeatReturn(
    id: string,
    tenantId: string,
    actorId: string,
    input: ReturnInput,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return recordExeatReturnTransition(
      this.prisma,
      id,
      tenantId,
      actorId,
      input,
      scope,
    );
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
    assertNoUnrecordedCollection(data.amount_paid, existing.amount_paid); // B65-C1
    assertMessBillBounds({
      total_amount: data.total_amount ?? existing.total_amount,
      amount_paid: existing.amount_paid,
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
