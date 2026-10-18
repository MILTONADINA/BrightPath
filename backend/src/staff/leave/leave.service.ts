import { Injectable } from '@nestjs/common';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { staff_leave_balances } from '@prisma/client';
import type { AppRole } from '../../auth/app-roles';
import { LeaveRequestsService } from './leave-requests.service';
import { LeaveBalanceService } from './leave-balance.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { LeaveRequestQueryDto } from './dto/leave-request-query.dto';

@Injectable()
export class LeaveService {
  constructor(
    private readonly requestsService: LeaveRequestsService,
    private readonly balanceService: LeaveBalanceService,
  ) {}

  createRequest(createDto: CreateLeaveRequestDto, callerUserId: string) {
    return this.requestsService.createRequest(createDto, callerUserId);
  }

  findAll(tenantId: string, query: LeaveRequestQueryDto = {}) {
    return this.requestsService.findAll(tenantId, query);
  }

  findAllRequests(tenantId: string, query: LeaveRequestQueryDto = {}) {
    return this.requestsService.findAllRequests(tenantId, query);
  }

  findByStaff(
    staffId: string,
    tenantId: string,
    query: PaginationQueryDto = {},
  ) {
    return this.requestsService.findByStaff(staffId, tenantId, query);
  }

  approve(
    id: string,
    tenantId: string,
    approverId: string,
    approverRoles?: readonly AppRole[],
  ) {
    return this.requestsService.approve(
      id,
      tenantId,
      approverId,
      approverRoles,
    );
  }

  reject(
    id: string,
    tenantId: string,
    approverId: string,
    reason: string,
    approverRoles?: readonly AppRole[],
  ) {
    return this.requestsService.reject(
      id,
      tenantId,
      approverId,
      reason,
      approverRoles,
    );
  }

  cancel(id: string, tenantId: string, staffId: string) {
    return this.requestsService.cancel(id, tenantId, staffId);
  }

  getBalance(
    staffId: string,
    tenantId: string,
  ): Promise<staff_leave_balances[]> {
    return this.balanceService.getBalance(staffId, tenantId);
  }
}
