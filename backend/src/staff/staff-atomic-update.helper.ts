import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { staffOrganizationScopeWhere } from './staff-organization-scope.helper';
import { STAFF_DIRECTORY_SCALAR_SELECT } from './staff-directory-select';

/** Audit resource type for staff-record mutations. */
export const STAFF_AUDIT_RESOURCE_TYPE = 'staff';

/**
 * Claim and update one still-live, tenant-and-organization-scoped staff row.
 *
 * Feature 17 FR-017 / INV-CONC-002: the update and its audit fact commit or
 * roll back together in ONE transaction. The audit fact carries opaque
 * identifiers and changed column NAMES only — never a value, so no personal
 * data is copied into audit_logs. The returned record is the minimized
 * directory scalar projection, never the whole row.
 */
export async function updateActiveStaffAtomically(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  organizationScope: ActorOrganizationScope,
  data: Prisma.staffUpdateManyMutationInput,
  actorUserId: string | null = null,
) {
  const changedFields = Object.keys(data)
    .filter((key) => key !== 'updated_at')
    .filter((key) => (data as Record<string, unknown>)[key] !== undefined)
    .sort();
  return prisma.$transaction(async (tx) => {
    const [updated] = await tx.staff.updateManyAndReturn({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...staffOrganizationScopeWhere(organizationScope),
      },
      data,
      select: STAFF_DIRECTORY_SCALAR_SELECT,
    });
    if (!updated) throw new BadRequestException('Staff member not found');
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorUserId,
        action: 'UPDATE',
        resource_type: STAFF_AUDIT_RESOURCE_TYPE,
        resource_id: updated.id,
        school_id: updated.organization_id,
        changes: {
          operation: 'staff.update',
          changed_fields: changedFields,
        } as Prisma.InputJsonValue,
        status: 'success',
      },
    });
    return updated;
  });
}
