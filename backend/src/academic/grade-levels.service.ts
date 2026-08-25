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
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { toIdCursorPage } from '../common/id-cursor-page.helper';

const GRADE_LEVEL_READ_ROLES = [
  'admin',
  'principal',
  'teacher',
  'hod',
  'parent',
  'student',
  'finance',
  'exam_officer',
  'owner',
] as const;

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
      ['admin'],
    );

    return this.prisma.grade_levels.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
      },
    });
  }

  async findAll(userId: string, query: PaginationQueryDto = {}) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new ForbiddenException(
        'User not found or not associated with a tenant',
      );
    }

    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      user.tenant_id,
      userId,
      GRADE_LEVEL_READ_ROLES,
    );
    const limit = Math.min(Math.max(query.limit ?? 100, 1), 100);
    const baseWhere: Prisma.grade_levelsWhereInput = {
      tenant_id: user.tenant_id,
      ...organizationRecordScopeWhere(scope),
    };
    const [rows, total] = await Promise.all([
      this.prisma.grade_levels.findMany({
        where: {
          ...baseWhere,
          ...(query.after ? { id: { gt: query.after } } : {}),
        },
        orderBy: { id: 'asc' },
        take: limit + 1,
      }),
      this.prisma.grade_levels.count({ where: baseWhere }),
    ]);
    return toIdCursorPage(rows, limit, total);
  }

  async findOne(id: string, tenantId: string, actorUserId: string) {
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      GRADE_LEVEL_READ_ROLES,
    );
    const gradeLevel = await this.prisma.grade_levels.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...organizationRecordScopeWhere(scope),
      },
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
    const existing = await this.prisma.grade_levels.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Grade level not found');
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin'],
    );
    assertScopeCoversOrganization(
      scope,
      existing.organization_id,
      'the grade-level school',
    );
    // A re-pointed organization must remain inside the actor's school scope.
    await assertOrganizationInTenant(
      this.prisma,
      tenantId,
      typeof data.organization_id === 'string'
        ? data.organization_id
        : existing.organization_id,
      actorUserId,
      ['admin'],
    );
    return this.prisma.grade_levels.update({ where: { id }, data });
  }

  async remove(id: string, tenantId: string, actorUserId: string) {
    const existing = await this.prisma.grade_levels.findFirst({
      where: { id, tenant_id: tenantId },
      select: { organization_id: true },
    });
    if (!existing) throw new NotFoundException('Grade level not found');
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin'],
    );
    assertScopeCoversOrganization(
      scope,
      existing.organization_id,
      'the grade-level school',
    );
    return deleteGradeLevelSafely(this.prisma, id, tenantId);
  }
}
