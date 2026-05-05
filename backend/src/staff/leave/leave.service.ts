import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateLeaveRequestDto,
  LeaveStatus,
} from './dto/create-leave-request.dto';
import { staff_leave_balances } from '@prisma/client';
import { LeaveRequestsService } from './leave-requests.service';
import { LeaveBalanceService } from './leave-balance.service';

@Injectable()
export class LeaveService {
  constructor(
    private readonly requestsService: LeaveRequestsService,
    private readonly balanceService: LeaveBalanceService,
  ) {}

  createRequest(createDto: CreateLeaveRequestDto) {
    return this.requestsService.createRequest(createDto);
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

  approve(id: string, tenantId: string, approverId: string) {
    return this.requestsService.approve(id, tenantId, approverId);
  }

  reject(id: string, tenantId: string, approverId: string, reason: string) {
    return this.requestsService.reject(id, tenantId, approverId, reason);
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
