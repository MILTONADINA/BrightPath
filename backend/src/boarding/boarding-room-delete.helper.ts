import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { countDormitoryAssignments } from './boarding-model-less-children.helper';
import {
  boardingRecordOrganizationWhere,
  boardingOrganizationScopeSql,
} from './boarding-organization-scope.helper';

export function deleteScopedDormitory(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  return prisma.$transaction(async (tx) => {
    const organizationScope = boardingOrganizationScopeSql(
      Prisma.sql`d.organization_id`,
      scope,
    );
    const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT d.id FROM public.dormitories d
      WHERE d.id = ${id}::uuid AND d.tenant_id = ${tenantId}::uuid
        ${organizationScope}
      FOR UPDATE OF d
    `);
    if (locked.length === 0) throw new NotFoundException('Dormitory not found');

    const [allocations, assignments] = await Promise.all([
      tx.bed_allocations.count({
        where: { dormitory_id: id, tenant_id: tenantId },
      }),
      countDormitoryAssignments(tx, id, tenantId),
    ]);
    if (allocations + assignments > 0) {
      throw new ConflictException(
        `Cannot delete dormitory: ${allocations} student bed allocation(s) and ` +
          `${assignments} dormitory assignment(s) reference it. Deallocate those first.`,
      );
    }
    const deleted = await tx.dormitories.deleteMany({
      where: {
        id,
        tenant_id: tenantId,
        ...boardingRecordOrganizationWhere(scope),
      },
    });
    if (deleted.count !== 1) throw new NotFoundException('Dormitory not found');
    return deleted;
  });
}

export function deleteScopedDormitoryRoom(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  return prisma.$transaction(async (tx) => {
    const organizationScope = boardingOrganizationScopeSql(
      Prisma.sql`d.organization_id`,
      scope,
    );
    const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT room.id
      FROM public.dormitory_rooms room
      JOIN public.dormitories d ON d.id = room.dormitory_id
      WHERE room.id = ${id}::uuid
        AND d.tenant_id = ${tenantId}::uuid
        ${organizationScope}
      FOR UPDATE OF room
    `);
    if (locked.length === 0) throw new NotFoundException('Room not found');

    const allocations = await tx.bed_allocations.count({
      where: { dormitory_room_id: id, tenant_id: tenantId },
    });
    if (allocations > 0) {
      throw new ConflictException(
        `Cannot delete room: ${allocations} student bed allocation(s) reference it. Deallocate those first.`,
      );
    }
    const deleted = await tx.dormitory_rooms.deleteMany({
      where: {
        id,
        dormitories: {
          tenant_id: tenantId,
          ...boardingRecordOrganizationWhere(scope),
        },
      },
    });
    if (deleted.count !== 1) throw new NotFoundException('Room not found');
    return deleted;
  });
}
