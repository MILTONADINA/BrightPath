import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import {
  updateDormitoryWithLockedWardens,
  createDormitoryWithLockedWardens,
} from './boarding-dormitory-write.helper';
import { BoardingPageQuery } from './boarding-list-pagination.helper';
import {
  DormitoryListQuery,
  listDormitories,
  listDormitoryRooms,
} from './boarding-operational-list.helper';
import {
  boardingRecordOrganizationWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';
import {
  deleteScopedDormitory,
  deleteScopedDormitoryRoom,
} from './boarding-room-delete.helper';

@Injectable()
export class BoardingRoomsService {
  constructor(private prisma: PrismaService) {}
  async createDormitory(
    data: Prisma.dormitoriesUncheckedCreateInput,
    actorUserId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      data.organization_id,
      actorUserId,
      ['admin', 'principal'],
    );
    assertScopeCoversOrganization(
      scope,
      data.organization_id,
      'the dormitory school',
    );
    return createDormitoryWithLockedWardens(this.prisma, data);
  }
  async findAllDormitories(
    tenantId: string,
    filters?: DormitoryListQuery,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return listDormitories(this.prisma, tenantId, filters, scope);
  }
  async findDormitoryById(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const dormitory = await this.prisma.dormitories.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...boardingRecordOrganizationWhere(scope),
      },
      include: {
        dormitory_rooms: {
          include: {
            bed_allocations: {
              // Canonical occupancy status written by allocateBed (see R7-15).
              where: {
                tenant_id: tenantId,
                status: 'occupied',
                students: {
                  tenant_id: tenantId,
                  ...boardingRecordOrganizationWhere(scope),
                  deleted_at: null,
                },
              },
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
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const dormitory = await this.findDormitoryById(id, tenantId, scope);
    return updateDormitoryWithLockedWardens(
      this.prisma,
      id,
      tenantId,
      data,
      scope,
      dormitory.organization_id,
    );
  }

  deleteDormitory(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return deleteScopedDormitory(this.prisma, id, tenantId, scope);
  }

  // ========== ROOMS ==========
  async createRoom(
    tenantId: string,
    data: Omit<Prisma.dormitory_roomsUncheckedCreateInput, 'tenant_id'>,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const dormitory = await this.prisma.dormitories.findFirst({
      where: {
        id: data.dormitory_id,
        tenant_id: tenantId,
        ...boardingRecordOrganizationWhere(scope),
      },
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
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return listDormitoryRooms(this.prisma, tenantId, dormitoryId, query, scope);
  }

  async updateRoom(
    id: string,
    tenantId: string,
    data: Prisma.dormitory_roomsUncheckedUpdateInput,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const room = await this.prisma.dormitory_rooms.findFirst({
      where: {
        id,
        dormitories: {
          tenant_id: tenantId,
          ...boardingRecordOrganizationWhere(scope),
        },
      },
    });
    if (!room) throw new NotFoundException('Room not found');
    const updated = await this.prisma.dormitory_rooms.updateMany({
      where: {
        id,
        dormitories: {
          tenant_id: tenantId,
          ...boardingRecordOrganizationWhere(scope),
        },
      },
      data: { ...data, updated_at: new Date() },
    });
    if (updated.count !== 1) throw new NotFoundException('Room not found');
    return this.prisma.dormitory_rooms.findFirst({
      where: {
        id,
        dormitories: {
          tenant_id: tenantId,
          ...boardingRecordOrganizationWhere(scope),
        },
      },
    });
  }

  deleteRoom(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return deleteScopedDormitoryRoom(this.prisma, id, tenantId, scope);
  }
}
