import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';

/**
 * ClassesGradeLevelsService — grade level CRUD + student count split from ClassesService.
 */
@Injectable()
export class ClassesGradeLevelsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllGradeLevels(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) throw new ForbiddenException('Tenant not found');

    return this.prisma.grade_levels.findMany({
      // prisma-scan-allow-unbounded: a tenant's grade-level reference list (on
      // the order of a dozen rows). It feeds class/enrolment pickers, so a cap
      // would silently hide a grade level and make its classes unselectable —
      // the truncation is worse than the scan.
      where: { tenant_id: user.tenant_id },
      orderBy: [{ level: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    });
  }

  async createGradeLevel(
    userId: string,
    data: Prisma.grade_levelsUncheckedCreateInput,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) throw new ForbiddenException('Tenant not found');

    // Validate the client-supplied organization against tenant and actor scope
    // before the BYPASSRLS write (no-op when absent).
    await assertOrganizationInTenant(
      this.prisma,
      user.tenant_id,
      data.organization_id,
      userId,
    );

    return this.prisma.grade_levels.create({
      data: { ...data, tenant_id: user.tenant_id },
    });
  }

  async updateGradeLevel(
    id: string,
    tenantId: string,
    data: Prisma.grade_levelsUncheckedUpdateInput,
    actorUserId: string,
  ) {
    const existing = await this.prisma.grade_levels.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Grade level not found');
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

  async removeGradeLevel(id: string, tenantId: string) {
    const existing = await this.prisma.grade_levels.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Grade level not found');
    // A level anchors classes, enrolments, fee structures, and exam timetable
    // entries. Archiving is atomic and preserves every current/future child FK.
    return this.prisma.grade_levels.updateMany({
      where: { id, tenant_id: tenantId },
      data: { is_active: false, updated_at: new Date() },
    });
  }
}
