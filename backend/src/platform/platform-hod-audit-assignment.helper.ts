import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { assertHodUserInTenant } from '../principal/principal-hod-tenant-guard';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { AssignHodDto } from './dto/assign-hod.dto';
import {
  assertDepartmentInScope,
  requireHodAuditScope,
} from './platform-hod-audit-scope.helper';

const HOD_ROLES = ['hod', 'hod_tvet'];

export async function assignPlatformHod(
  prisma: PrismaService,
  tenantId: string | null,
  dto: AssignHodDto,
  actorScope?: ActorOrganizationScope,
): Promise<{ success: boolean }> {
  const scope = requireHodAuditScope(actorScope);
  if (!tenantId) throw new BadRequestException('Tenant context required');
  const startDate = await resolveTenantLocalDate(prisma, tenantId);
  return prisma.$transaction(async (tx) => {
    const department = await tx.departments.findFirst({
      where: { id: dto.departmentId, tenant_id: tenantId },
      select: { id: true, organization_id: true, school_id: true },
    });
    if (!department) throw new NotFoundException('Department not found');
    const organizationId = assertDepartmentInScope(scope, department);

    await assertHodUserInTenant(
      tx as unknown as PrismaService,
      tenantId,
      dto.hodId,
    );
    const [targetRole, targetStaff] = await Promise.all([
      tx.user_roles.findFirst({
        where: {
          tenant_id: tenantId,
          user_id: dto.hodId,
          role: { in: HOD_ROLES },
          OR: [{ organization_id: organizationId }, { organization_id: null }],
        },
        select: { id: true },
      }),
      tx.staff.findFirst({
        where: {
          tenant_id: tenantId,
          user_id: dto.hodId,
          organization_id: organizationId,
          deleted_at: null,
        },
        select: { id: true },
      }),
    ]);
    if (!targetRole || !targetStaff) {
      throw new NotFoundException(
        'HOD user is unavailable in the department organization',
      );
    }

    const existing = await tx.hod_assignments.findFirst({
      where: {
        tenant_id: tenantId,
        department_id: dto.departmentId,
        user_id: dto.hodId,
        end_date: null,
      },
      select: { id: true },
    });
    if (existing) return { success: true };

    await tx.hod_assignments.create({
      data: {
        tenant_id: tenantId,
        department_id: dto.departmentId,
        user_id: dto.hodId,
        start_date: startDate,
      },
    });
    return { success: true };
  });
}
