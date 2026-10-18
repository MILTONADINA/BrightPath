import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { ACTIVITIES_HOUSE_WRITE_ROLES } from './activities-house-policy.roles';

export interface HouseCreateInput {
  tenant_id: string;
  actor_user_id: string;
  name: string;
  color?: string;
  motto?: string;
  house_master_id?: string;
}

export async function createHouse(
  prisma: PrismaService,
  data: HouseCreateInput,
) {
  const organizationId = await resolveActorCapabilityOrganizationId(
    prisma,
    data.tenant_id,
    data.actor_user_id,
    ACTIVITIES_HOUSE_WRITE_ROLES,
  );
  if (data.house_master_id) {
    const staff = await prisma.staff.findFirst({
      where: {
        id: data.house_master_id,
        tenant_id: data.tenant_id,
        organization_id: organizationId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!staff) throw new NotFoundException('House master not found');
  }
  return prisma.houses.create({
    data: {
      tenant_id: data.tenant_id,
      organization_id: organizationId,
      name: data.name,
      color: data.color ?? null,
      motto: data.motto ?? null,
      house_master_id: data.house_master_id ?? null,
    },
  });
}
