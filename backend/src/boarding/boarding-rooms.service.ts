import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { assertDormitoryWardensInTenant } from './boarding-dormitory-warden.helper';
import { BoardingPageQuery } from './boarding-list-pagination.helper';
import {
  DormitoryListQuery,
  listDormitories,
  listDormitoryRooms,
} from './boarding-operational-list.helper';

@Injectable()
export class BoardingRoomsService {
  constructor(private prisma: PrismaService) {}

  // ========== DORMITORIES ==========
  async createDormitory(data: Prisma.dormitoriesUncheckedCreateInput) {
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      data.organization_id,
    );
    await assertDormitoryWardensInTenant(this.prisma, data.tenant_id, data);
    return this.prisma.dormitories.create({ data });
  }

  async findAllDormitories(tenantId: string, filters?: DormitoryListQuery) {
    return listDormitories(this.prisma, tenantId, filters);
  }

  async findDormitoryById(id: string, tenantId: string) {
    const dormitory = await this.prisma.dormitories.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        dormitory_rooms: {
          include: {
            bed_allocations: {
              // Canonical occupancy status written by allocateBed (see R7-15).
              where: { status: 'occupied' },
              include: { students: { select: STUDENT_IDENTITY_SELECT } },
            },
          },
        },
      },
    });
    if (!dormitory) throw new NotFoundException('Dormitory not found');
    return dormitory;
  }

  async updateDormitory(
    id: string,
    tenantId: string,
    data: Prisma.dormitoriesUncheckedUpdateInput,
  ) {
    await this.findDormitoryById(id, tenantId);
    await assertDormitoryWardensInTenant(this.prisma, tenantId, data);
    return this.prisma.dormitories.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteDormitory(id: string, tenantId: string) {
    await this.findDormitoryById(id, tenantId);
    // R28-sib: deleting a dormitory cascades through dormitory_rooms into
    // bed_allocations (both onDelete: Cascade, neither has deleted_at).
    // bed_allocations is the boarding analogue of transport_assignments — it
    // ties STUDENTS to beds with allocation/deallocation dates and academic
    // year, orthogonal data that survives the room/dorm. A bare deleteMany would
    // permanently hard-wipe that student boarding state, so block when any
    // bed allocations reference the dormitory. (dormitory_rooms are pure
    // lifecycle children of the dorm and are NOT a blocker on their own.)
    // justified: child FK is RESTRICT
    const allocations = await this.prisma.bed_allocations.count({
      where: { dormitory_id: id, tenant_id: tenantId },
    });
    if (allocations > 0) {
      throw new ConflictException(
        `Cannot delete dormitory: ${allocations} student bed allocation(s) reference it. Deallocate those first.`,
      );
    }
    return this.prisma.dormitories.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  // ========== ROOMS ==========
  async createRoom(
    tenantId: string,
    data: Prisma.dormitory_roomsUncheckedCreateInput,
  ) {
    const dormitory = await this.prisma.dormitories.findFirst({
      where: { id: data.dormitory_id, tenant_id: tenantId },
    });
    if (!dormitory) throw new NotFoundException('Dormitory not found');
    // Stamp the resolved tenant on the row so tenant-scoped reads/deletes match.
    return this.prisma.dormitory_rooms.create({
      data: { ...data, tenant_id: tenantId },
    });
  }

  async findAllRooms(
    tenantId: string,
    dormitoryId?: string,
    query: BoardingPageQuery = {},
  ) {
    return listDormitoryRooms(this.prisma, tenantId, dormitoryId, query);
  }

  async updateRoom(
    id: string,
    tenantId: string,
    data: Prisma.dormitory_roomsUncheckedUpdateInput,
  ) {
    const room = await this.prisma.dormitory_rooms.findFirst({
      where: { id, dormitories: { tenant_id: tenantId } },
    });
    if (!room) throw new NotFoundException('Room not found');
    return this.prisma.dormitory_rooms.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteRoom(id: string, tenantId: string) {
    const room = await this.prisma.dormitory_rooms.findFirst({
      where: { id, dormitories: { tenant_id: tenantId } },
    });
    if (!room) throw new NotFoundException('Room not found');
    // R28-sib: bed_allocations.dormitory_room_id is onDelete: Cascade (no
    // deleted_at), so deleting a room hard-wipes every student bed allocation
    // in it (which student sleeps where, allocation dates). Block when any
    // exist — mirror the deleteDormitory guard at the room granularity.
    // justified: child FK is RESTRICT
    const allocations = await this.prisma.bed_allocations.count({
      where: { dormitory_room_id: id, tenant_id: tenantId },
    });
    if (allocations > 0) {
      throw new ConflictException(
        `Cannot delete room: ${allocations} student bed allocation(s) reference it. Deallocate those first.`,
      );
    }
    // Scope the delete via the dormitory relation (same predicate as the guard
    // lookup) — dormitory_rooms.tenant_id can be null on legacy rows, so a
    // direct tenant_id match would silently delete nothing.
    return this.prisma.dormitory_rooms.deleteMany({
      where: { id, dormitories: { tenant_id: tenantId } },
    });
  }
}
