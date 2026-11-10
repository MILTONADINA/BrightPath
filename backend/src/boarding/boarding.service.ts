import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BoardingRoomsService } from './boarding-rooms.service';
import { BoardingAllocationsService } from './boarding-allocations.service';
import { BoardingExeatService } from './boarding-exeat.service';
import type { ReturnInput } from './boarding-exeat-return.helper';
import type { LeaveDecisionIntent } from './boarding-leave-decision-intent.helper';
import { BoardingStatsService } from './boarding-stats.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';

@Injectable()
export class BoardingService {
  constructor(
    private rooms: BoardingRoomsService,
    private allocations: BoardingAllocationsService,
    private exeat: BoardingExeatService,
    private stats: BoardingStatsService,
  ) {}

  // ========== DORMITORIES ==========
  createDormitory(
    data: Prisma.dormitoriesUncheckedCreateInput,
    actorUserId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.rooms.createDormitory(data, actorUserId, scope);
  }
  findAllDormitories(
    tenantId: string,
    filters?: Parameters<BoardingRoomsService['findAllDormitories']>[1],
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.rooms.findAllDormitories(tenantId, filters, scope);
  }
  findDormitoryById(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.rooms.findDormitoryById(id, tenantId, scope);
  }
  updateDormitory(
    id: string,
    tenantId: string,
    data: Prisma.dormitoriesUncheckedUpdateInput,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.rooms.updateDormitory(id, tenantId, data, scope);
  }
  deleteDormitory(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.rooms.deleteDormitory(id, tenantId, scope);
  }

  // ========== ROOMS ==========
  createRoom(
    tenantId: string,
    data: Prisma.dormitory_roomsUncheckedCreateInput,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.rooms.createRoom(tenantId, data, scope);
  }
  findAllRooms(
    tenantId: string,
    dormitoryId?: string,
    query?: Parameters<BoardingRoomsService['findAllRooms']>[2],
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.rooms.findAllRooms(tenantId, dormitoryId, query, scope);
  }
  updateRoom(
    id: string,
    tenantId: string,
    data: Prisma.dormitory_roomsUncheckedUpdateInput,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.rooms.updateRoom(id, tenantId, data, scope);
  }
  deleteRoom(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.rooms.deleteRoom(id, tenantId, scope);
  }

  // ========== BED ALLOCATIONS ==========
  allocateBed(data: Parameters<BoardingAllocationsService['allocateBed']>[0]) {
    return this.allocations.allocateBed(data);
  }
  endBedAllocation(
    allocationId: string,
    tenantId: string,
    endDate: Date,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.allocations.endBedAllocation(
      allocationId,
      tenantId,
      endDate,
      scope,
    );
  }
  transitionAllocationStatus(
    allocationId: string,
    tenantId: string,
    target: 'active' | 'rejected',
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.allocations.transitionAllocationStatus(
      allocationId,
      tenantId,
      target,
      scope,
    );
  }
  findBedAllocations(
    tenantId: string,
    filters?: Parameters<BoardingAllocationsService['findBedAllocations']>[1],
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.allocations.findBedAllocations(tenantId, filters, scope);
  }

  // ========== EXEAT REQUESTS ==========
  createExeatRequest(
    data: Prisma.exeat_requestsUncheckedCreateInput,
    callerSub?: string,
    callerRoles?: string[],
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.exeat.createExeatRequest(data, callerSub, callerRoles, scope);
  }
  findExeatRequests(
    tenantId: string,
    filters?: Parameters<BoardingExeatService['findExeatRequests']>[1],
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.exeat.findExeatRequests(tenantId, filters, scope);
  }
  approveExeatRequest(
    id: string,
    tenantId: string,
    approverId: string,
    scope: ActorOrganizationScope,
    intent: LeaveDecisionIntent,
  ) {
    return this.exeat.approveExeatRequest(
      id,
      tenantId,
      approverId,
      scope,
      intent,
    );
  }
  rejectExeatRequest(
    id: string,
    tenantId: string,
    actorId: string,
    reason: string,
    scope: ActorOrganizationScope,
    intent: LeaveDecisionIntent,
  ) {
    return this.exeat.rejectExeatRequest(
      id,
      tenantId,
      actorId,
      reason,
      scope,
      intent,
    );
  }
  recordExeatReturn(
    id: string,
    tenantId: string,
    actorId: string,
    input: ReturnInput,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.exeat.recordExeatReturn(id, tenantId, actorId, input, scope);
  }

  // ========== MESS BILLS ==========
  createMessBill(
    data: Prisma.mess_billsUncheckedCreateInput,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.exeat.createMessBill(data, scope);
  }
  findMessBills(
    tenantId: string,
    filters?: Parameters<BoardingExeatService['findMessBills']>[1],
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.exeat.findMessBills(tenantId, filters, scope);
  }
  updateMessBill(
    id: string,
    data: Prisma.mess_billsUncheckedUpdateInput,
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.exeat.updateMessBill(id, data, tenantId, scope);
  }

  // ========== STATS ==========
  getBoardingStats(
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return this.stats.getBoardingStats(tenantId, scope);
  }
}
