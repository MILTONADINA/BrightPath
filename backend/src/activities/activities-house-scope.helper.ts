import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

export async function resolveHouseScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly string[],
): Promise<ActorOrganizationScope> {
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    roles,
  );
}

export async function assertHouseScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  houseId: string,
  roles: readonly string[],
) {
  const house = await prisma.houses.findFirst({
    where: { id: houseId, tenant_id: tenantId },
    select: { id: true, organization_id: true },
  });
  if (!house) throw new NotFoundException('House not found');
  const scope = await resolveHouseScope(prisma, tenantId, userId, roles);
  assertScopeCoversOrganization(
    scope,
    house.organization_id,
    'the house school',
  );
  return house;
}

export async function assertHouseStudentScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  houseId: string,
  studentId: string,
  roles: readonly string[],
) {
  const [house, student] = await Promise.all([
    assertHouseScope(prisma, tenantId, userId, houseId, roles),
    prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true, organization_id: true },
    }),
  ]);
  if (!student) throw new NotFoundException('Student not found');
  if (student.organization_id !== house.organization_id) {
    throw new BadRequestException(
      'Student and house must belong to the same school',
    );
  }
  return house;
}
