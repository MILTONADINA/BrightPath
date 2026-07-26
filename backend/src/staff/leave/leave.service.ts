import { Injectable } from '@nestjs/common';
import {
  CreateLeaveRequestDto,
  LeaveStatus,
} from './dto/create-leave-request.dto';
import { staff_leave_balances } from '@prisma/client';
import type { AppRole } from '../../auth/app-roles';
import { LeaveRequestsService } from './leave-requests.service';
import { LeaveBalanceService } from './leave-balance.service';

@Injectable()
export class LeaveService {
  constructor(
    private readonly requestsService: LeaveRequestsService,
    private readonly balanceService: LeaveBalanceService,
  ) {}

  createRequest(createDto: CreateLeaveRequestDto, callerUserId: string) {
    return this.requestsService.createRequest(createDto, callerUserId);
  }

  findAll(tenantId: string, status?: LeaveStatus) {
    return this.requestsService.findAll(tenantId, status);
  }

  findAllRequests(tenantId: string, status?: LeaveStatus) {
    return this.requestsService.findAllRequests(tenantId, status);
  }

  findByStaff(staffId: string, tenantId: string) {
    return this.requestsService.findByStaff(staffId, tenantId);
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
