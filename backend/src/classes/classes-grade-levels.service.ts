import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { refuseDerivedRow } from '../common/academic-derived-row.helper';
import {
  assertActorScopedToOrganization,
  organizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import {
  CLASSES_READ_ROLES,
  CLASSES_WRITE_ROLES,
} from './classes-policy.roles';
import { grantedGradeSchool } from '../academic/grade-level-granted-school.helper';
import { updateScopedClassGradeLevel } from './classes-grade-level-update.helper';

/**
 * ClassesGradeLevelsService — grade level CRUD + student count split from ClassesService.
 */
@Injectable()
export class ClassesGradeLevelsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllGradeLevels(userId: string, grantedSchools?: string[]) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) throw new ForbiddenException('Tenant not found');
    // A grant holder has no role row to resolve a scope from.
    const scope = grantedSchools
      ? { tenantWide: false, organizationIds: grantedSchools }
      : await resolveActorCapabilityOrganizationScope(
          this.prisma,
          user.tenant_id,
          userId,
          CLASSES_READ_ROLES,
        );

    return this.prisma.grade_levels.findMany({
      // prisma-scan-allow-unbounded: a tenant's grade-level reference list (on
      // the order of a dozen rows). It feeds class/enrolment pickers, so a cap
      // would silently hide a grade level and make its classes unselectable —
      // the truncation is worse than the scan.
      where: {
        tenant_id: user.tenant_id,
        ...organizationRecordScopeWhere(scope),
      },
      orderBy: [{ level: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    });
  }

  /** `granted` are the schools the named grant admitted (feature 30). */
  async createGradeLevel(
    tenantId: string,
    granted: readonly string[],
    data: Prisma.grade_levelsUncheckedCreateInput,
  ) {
    const organizationId = grantedGradeSchool(granted, data.organization_id);
    return this.prisma.grade_levels.create({
      data: {
        ...data,
        organization_id: organizationId,
        tenant_id: tenantId,
      },
    });
  }

  async updateGradeLevel(
    id: string,
    tenantId: string,
    data: Prisma.grade_levelsUncheckedUpdateInput,
    actorUserId: string,
  ) {
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      CLASSES_WRITE_ROLES,
    );
    return updateScopedClassGradeLevel(
      this.prisma,
      id,
      tenantId,
      data,
      actorUserId,
      scope,
    );
  }

  async removeGradeLevel(id: string, tenantId: string, actorUserId: string) {
    const existing = await this.prisma.grade_levels.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Grade level not found');
    await assertActorScopedToOrganization(
      this.prisma,
      tenantId,
      actorUserId,
      existing.organization_id,
      CLASSES_WRITE_ROLES,
      'the grade-level school',
    );
    refuseDerivedRow(existing.source_record);
    // A level anchors classes, enrolments, fee structures, and exam timetable
    // entries. Archiving is atomic and preserves every current/future child FK.
    return this.prisma.grade_levels.updateMany({
      where: { id, tenant_id: tenantId },
      data: { is_active: false, updated_at: new Date() },
    });
  }
}
