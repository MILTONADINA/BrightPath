import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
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
      where: { tenant_id: user.tenant_id },
      take: 100,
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

    // R53-01: client-supplied organization_id is a cross-tenant FK; validate it
    // in the caller's tenant before the write (Prisma bypasses RLS; no-op when absent).
    await assertOrganizationInTenant(
      this.prisma,
      user.tenant_id,
      data.organization_id,
    );

    return this.prisma.grade_levels.create({
      data: { ...data, tenant_id: user.tenant_id },
    });
  }

  async updateGradeLevel(
    id: string,
    tenantId: string,
    data: Prisma.grade_levelsUncheckedUpdateInput,
  ) {
    const existing = await this.prisma.grade_levels.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Grade level not found');
    // R53-01: validate a re-pointed organization_id stays in the caller's tenant.
    await assertOrganizationInTenant(
      this.prisma,
      tenantId,
      typeof data.organization_id === 'string'
        ? data.organization_id
        : undefined,
    );
    return this.prisma.grade_levels.update({ where: { id }, data });
  }

  async removeGradeLevel(id: string, tenantId: string) {
    const existing = await this.prisma.grade_levels.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Grade level not found');
    // R28-01: this second delete path (DELETE /classes/grade-levels/:id) missed
    // the round-9 guard added on academic/grade-levels.service.ts. grade_levels
    // has no deleted_at (hard-delete only) and student_enrollments.grade_level_id
    // + classes.grade_level_id are onDelete: Cascade — so a bare deleteMany here
    // permanently wipes every enrollment and class on the level. Block when
    // dependent academic records exist (mirrors GradeLevelsService.remove).
    const [enrollments, classes] = await Promise.all([
      this.prisma.student_enrollments.count({
        where: { grade_level_id: id, tenant_id: tenantId },
      }),
      this.prisma.classes.count({
        where: { grade_level_id: id, tenant_id: tenantId },
      }),
    ]);
    const dependents = enrollments + classes;
    if (dependents > 0) {
      throw new ConflictException(
        `Cannot delete grade level: ${dependents} dependent record(s) (enrollments or classes) reference it. Remove those first.`,
      );
    }
    return this.prisma.grade_levels.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
