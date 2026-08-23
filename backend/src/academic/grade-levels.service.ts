import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { deleteGradeLevelSafely } from './academic-delete-guard';
import {
  organizationRecordScopeWhere,
  resolveActorOrganizationScope,
} from '../common/organization-scope.helper';

@Injectable()
export class GradeLevelsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, data: Prisma.grade_levelsUncheckedCreateInput) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new ForbiddenException(
        'User not found or not associated with a tenant',
      );
    }

    // Validate the client-supplied organization against tenant and actor scope
    // before the BYPASSRLS write (no-op when absent).
    await assertOrganizationInTenant(
      this.prisma,
      user.tenant_id,
      data.organization_id,
      userId,
    );

    return this.prisma.grade_levels.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
      },
    });
  }

  async findAll(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new ForbiddenException(
        'User not found or not associated with a tenant',
      );
    }

    const scope = await resolveActorOrganizationScope(
      this.prisma,
      user.tenant_id,
      userId,
    );
    return this.prisma.grade_levels.findMany({
      where: {
        tenant_id: user.tenant_id,
        ...organizationRecordScopeWhere(scope),
      },
      orderBy: {
        level: 'asc',
      },
      take: 100,
    });
  }

  async findOne(id: string, tenantId: string) {
    const gradeLevel = await this.prisma.grade_levels.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!gradeLevel) {
      throw new NotFoundException('Grade level not found');
    }
    return gradeLevel;
  }

  async update(
    id: string,
    tenantId: string,
    data: Prisma.grade_levelsUncheckedUpdateInput,
    actorUserId: string,
  ) {
    const existing = await this.findOne(id, tenantId);
    // A re-pointed organization must remain inside the actor's school scope.
    await assertOrganizationInTenant(
      this.prisma,
      tenantId,
      typeof data.organization_id === 'string'
        ? data.organization_id
        : existing.organization_id,
      actorUserId,
    );
    return this.prisma.grade_levels.update({ where: { id }, data });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return deleteGradeLevelSafely(this.prisma, id, tenantId);
  }
}
