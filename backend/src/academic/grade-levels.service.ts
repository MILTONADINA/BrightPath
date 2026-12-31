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
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import {
  requestedGradeOrganization,
  updateGradeLevelWithFeeGuard,
} from './grade-level-reparent.helper';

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
    // No caller id: refuse before the lookup (Prisma rejects an undefined key).
    const user = userId
      ? await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true },
        })
      : null;

    if (!user || !user.tenant_id) {
      throw new ForbiddenException(
        'User not found or not associated with a tenant',
      );
    }

    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      user.tenant_id,
      userId,
      ['admin'],
    );
    // NULL-school content is tenant-wide; read visibility is not write authority.
    assertScopeCoversOrganization(scope, data.organization_id);
    // Validate the client-supplied organization before the BYPASSRLS write.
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

  async findAll(
    userId: string,
    query: PaginationQueryDto = {},
    held?: string[],
  ) {
    const user = userId
      ? await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true },
        })
      : null;

    if (!user || !user.tenant_id) {
      throw new ForbiddenException(
        'User not found or not associated with a tenant',
      );
    }

    const schools = held
      ? { organization_id: { in: held } }
      : organizationRecordScopeWhere(
          await resolveActorCapabilityOrganizationScope(
            this.prisma,
            user.tenant_id,
            userId,
            GRADE_LEVEL_READ_ROLES,
          ),
        );
    const limit = Math.min(Math.max(query.limit ?? 100, 1), 100);
    const baseWhere: Prisma.grade_levelsWhereInput = {
      tenant_id: user.tenant_id,
      ...schools,
    };
    const [rows, total] = await Promise.all([
      this.prisma.grade_levels.findMany({
        where: {
          ...baseWhere,
          ...(query.after ? { id: { gt: query.after } } : {}),
        },
        ...(held
          ? {
              select: {
                id: true,
                name: true,
                code: true,
                level: true,
                organization_id: true,
              },
            }
          : {}),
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
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin'],
    );
    const requestedOrganization = requestedGradeOrganization(
      data.organization_id,
    );
    return updateGradeLevelWithFeeGuard(this.prisma, {
      id,
      tenantId,
      actorUserId,
      requestedOrganization,
      data,
      scope,
    });
  }

  async remove(id: string, tenantId: string, actorUserId: string) {
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin'],
    );
    const where = requiredOrganizationRecordScopeWhere(scope);
    const existing = await this.prisma.grade_levels.findFirst({
      where: { id, tenant_id: tenantId, ...where },
      select: { organization_id: true },
    });
    if (!existing) throw new NotFoundException('Grade level not found');
    return deleteGradeLevelSafely(this.prisma, id, tenantId, where);
  }
}
