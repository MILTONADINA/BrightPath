import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { LeaveRequestQueryDto } from './dto/leave-request-query.dto';
import {
  LeaveBalanceTxHelper,
  type LeaveDeps,
} from './leave-balance-tx.helper';
import { LeaveSelfStaffHelper } from './leave-self-staff.helper';
import {
  cancelLeaveRequest,
  decideLeaveRequest,
  type DecideRequest,
} from './leave-cancel.helper';
import { createLeaveRequest } from './leave-request-create.helper';
import {
  findAllLeaveRequests,
  findLeaveRequestsByStaff,
  readLeaveEvidence,
} from './leave-requests-query.helper';
import {
  readProjectedRequest,
  type LeaveReader,
} from './leave-projection.helper';

/** Leave requests: thin orchestration over the transactional helpers. */
@Injectable()
export class LeaveRequestsService {
  private readonly deps: LeaveDeps;

  constructor(
    private prisma: PrismaService,
    balanceTx: LeaveBalanceTxHelper,
    private selfStaff: LeaveSelfStaffHelper,
  ) {
    this.deps = { prisma, ledger: balanceTx, selfStaff };
  }

  private async readerOf(
    userId: string,
    tenantId: string,
  ): Promise<LeaveReader> {
    return {
      userId,
      ownStaffId: await this.selfStaff.findSelfStaffId(userId, tenantId),
    };
  }

  /**
   * Every request this service returns after a write is re-read and projected
   * for its caller (leave-projection.helper): the requester sees their own
   * request in full, the designated decider the whole request, and any other
   * manager only the category and dates.
   */
  private async projected(
    head: {
      id: string;
      staff_id: string;
      organization_id: string | null;
    } | null,
    tenantId: string,
    userId: string,
  ) {
    if (!head) throw new NotFoundException('Leave request not found');
    // A request not yet backfilled with its school resolves to its staff
    // member's school, as the decide and cancel pipelines do.
    const organizationId =
      head.organization_id ??
      (await this.selfStaff.organizationOfStaff(head.staff_id, tenantId));
    return readProjectedRequest(
      this.prisma,
      tenantId,
      organizationId,
      head.id,
      await this.readerOf(userId, tenantId),
    );
  }

  async createRequest(createDto: CreateLeaveRequestDto, callerUserId: string) {
    const head = await createLeaveRequest(this.deps, createDto, callerUserId);
    return this.projected(head, createDto.tenant_id, callerUserId);
  }

  async findAll(
    tenantId: string,
    query: LeaveRequestQueryDto,
    actorUserId: string,
  ) {
    return findAllLeaveRequests(
      this.prisma,
      tenantId,
      query,
      await this.readerOf(actorUserId, tenantId),
      await this.selfStaff.managedScope(tenantId, actorUserId),
    );
  }

  findAllRequests(
    tenantId: string,
    query: LeaveRequestQueryDto,
    actorUserId: string,
  ) {
    return this.findAll(tenantId, query, actorUserId);
  }

  async findByStaff(
    staffId: string,
    tenantId: string,
    organizationId: string,
    query: LeaveRequestQueryDto,
    actorUserId: string,
  ) {
    const reader = await this.readerOf(actorUserId, tenantId);
    return findLeaveRequestsByStaff(
      this.prisma,
      staffId,
      tenantId,
      organizationId,
      query,
      reader,
    );
  }

  async decide(
    id: string,
    tenantId: string,
    deciderUserId: string,
    dto: DecideRequest,
  ) {
    const head = await decideLeaveRequest(
      this.deps,
      id,
      tenantId,
      deciderUserId,
      dto,
    );
    return this.projected(head, tenantId, deciderUserId);
  }

  approve(id: string, tenantId: string, approverId: string, intentId: string) {
    return this.decide(id, tenantId, approverId, {
      decision: 'APPROVED',
      intent_id: intentId,
    });
  }

  reject(
    id: string,
    tenantId: string,
    approverId: string,
    reason: string,
    intentId: string,
  ) {
    return this.decide(id, tenantId, approverId, {
      decision: 'REJECTED',
      intent_id: intentId,
      reason,
    });
  }

  async cancel(
    id: string,
    tenantId: string,
    actorUserId: string,
    intentId: string,
  ) {
    const head = await cancelLeaveRequest(
      this.deps,
      id,
      tenantId,
      actorUserId,
      intentId,
    );
    return this.projected(head, tenantId, actorUserId);
  }

  async readEvidence(id: string, tenantId: string, actorUserId: string) {
    return readLeaveEvidence(
      this.prisma,
      tenantId,
      id,
      await this.readerOf(actorUserId, tenantId),
      await this.selfStaff.managedScope(tenantId, actorUserId),
    );
  }
}
