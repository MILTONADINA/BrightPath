import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';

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

    // R53-01: organization_id is a client-supplied FK to the cross-tenant
    // organizations table; the Prisma DB role bypasses RLS, so validate it
    // belongs to the caller's tenant before the write (no-op when absent).
    await assertOrganizationInTenant(
      this.prisma,
      user.tenant_id,
      data.organization_id,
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

    return this.prisma.grade_levels.findMany({
      where: {
        tenant_id: user.tenant_id,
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
  ) {
    await this.findOne(id, tenantId);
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

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    // R9-10: grade_levels has no deleted_at (hard-delete only) and
    // student_enrollments.grade_level_id is onDelete: Cascade — deleting a grade
    // level cascade-wipes every enrollment (and class) on it. Block the delete
    // when dependent enrollments or classes exist.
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
