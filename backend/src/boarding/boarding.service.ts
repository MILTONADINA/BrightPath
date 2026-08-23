import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BoardingRoomsService } from './boarding-rooms.service';
import { BoardingAllocationsService } from './boarding-allocations.service';
import { BoardingExeatService } from './boarding-exeat.service';
import { BoardingStatsService } from './boarding-stats.service';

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
  ) {
    return this.rooms.createDormitory(data, actorUserId);
  }
  findAllDormitories(
    tenantId: string,
    filters?: Parameters<BoardingRoomsService['findAllDormitories']>[1],
  ) {
    return this.rooms.findAllDormitories(tenantId, filters);
  }
  findDormitoryById(id: string, tenantId: string) {
    return this.rooms.findDormitoryById(id, tenantId);
  }
  updateDormitory(
    id: string,
    tenantId: string,
    data: Prisma.dormitoriesUncheckedUpdateInput,
  ) {
    return this.rooms.updateDormitory(id, tenantId, data);
  }
  deleteDormitory(id: string, tenantId: string) {
    return this.rooms.deleteDormitory(id, tenantId);
  }

  // ========== ROOMS ==========
  createRoom(
    tenantId: string,
    data: Prisma.dormitory_roomsUncheckedCreateInput,
  ) {
    return this.rooms.createRoom(tenantId, data);
  }
  findAllRooms(
    tenantId: string,
    dormitoryId?: string,
    query?: Parameters<BoardingRoomsService['findAllRooms']>[2],
  ) {
    return this.rooms.findAllRooms(tenantId, dormitoryId, query);
  }
  updateRoom(
    id: string,
    tenantId: string,
    data: Prisma.dormitory_roomsUncheckedUpdateInput,
  ) {
    return this.rooms.updateRoom(id, tenantId, data);
  }
  deleteRoom(id: string, tenantId: string) {
    return this.rooms.deleteRoom(id, tenantId);
  }

  // ========== BED ALLOCATIONS ==========
  allocateBed(data: Parameters<BoardingAllocationsService['allocateBed']>[0]) {
    return this.allocations.allocateBed(data);
  }
  endBedAllocation(allocationId: string, tenantId: string, endDate: Date) {
    return this.allocations.endBedAllocation(allocationId, tenantId, endDate);
  }
  transitionAllocationStatus(
    allocationId: string,
    tenantId: string,
    target: 'active' | 'rejected',
  ) {
    return this.allocations.transitionAllocationStatus(
      allocationId,
      tenantId,
      target,
    );
  }
  findBedAllocations(
    tenantId: string,
    filters?: Parameters<BoardingAllocationsService['findBedAllocations']>[1],
  ) {
    return this.allocations.findBedAllocations(tenantId, filters);
  }

  // ========== EXEAT REQUESTS ==========
  createExeatRequest(
    data: Prisma.exeat_requestsUncheckedCreateInput,
    callerSub?: string,
    callerRoles?: string[],
  ) {
    return this.exeat.createExeatRequest(data, callerSub, callerRoles);
  }
  findExeatRequests(
    tenantId: string,
    filters?: Parameters<BoardingExeatService['findExeatRequests']>[1],
  ) {
    return this.exeat.findExeatRequests(tenantId, filters);
  }
  approveExeatRequest(id: string, tenantId: string, approverId: string) {
    return this.exeat.approveExeatRequest(id, tenantId, approverId);
  }
  rejectExeatRequest(id: string, tenantId: string, reason: string) {
    return this.exeat.rejectExeatRequest(id, tenantId, reason);
  }
  recordExeatReturn(id: string, tenantId: string) {
    return this.exeat.recordExeatReturn(id, tenantId);
  }

  // ========== MESS BILLS ==========
  createMessBill(data: Prisma.mess_billsUncheckedCreateInput) {
    return this.exeat.createMessBill(data);
  }
  findMessBills(
    tenantId: string,
    filters?: Parameters<BoardingExeatService['findMessBills']>[1],
  ) {
    return this.exeat.findMessBills(tenantId, filters);
  }
  updateMessBill(
    id: string,
    data: Prisma.mess_billsUncheckedUpdateInput,
    tenantId: string,
  ) {
    return this.exeat.updateMessBill(id, data, tenantId);
  }

  // ========== STATS ==========
  getBoardingStats(tenantId: string) {
    return this.stats.getBoardingStats(tenantId);
  }
}
