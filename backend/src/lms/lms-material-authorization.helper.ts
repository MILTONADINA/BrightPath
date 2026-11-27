import { NotFoundException } from '@nestjs/common';
import { expandRoleImplications, normalizeRole } from '../auth/app-roles';
import { assertCourseMaterialOwner } from '../academic/course-material-ownership.helper';
import {
  type ActorRoleRow,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';

export async function authorizeLmsMaterialTarget(
  prisma: PrismaService,
  params: {
    materialId: string;
    tenantId: string;
    userId: string;
    authorizedRoleRows: readonly ActorRoleRow[];
    requireOwner: boolean;
    /** Roles whose rows must be effective in the material's school (default: authors). */
    capabilityRoles?: readonly string[];
  },
) {
  const material = await prisma.course_materials.findFirst({
    where: { id: params.materialId, tenant_id: params.tenantId },
  });
  if (!material) throw new NotFoundException('Course material not found');

  const effectiveRoles = [
    ...new Set(
      expandRoleImplications(
        rolesEffectiveInOrganization(
          roleRowsAuthorizingCapabilities(
            params.authorizedRoleRows,
            params.capabilityRoles ?? LMS_MATERIAL_AUTHOR_ROLES,
          ),
          material.organization_id,
        )
          .map((role) => normalizeRole(role))
          .filter((role): role is NonNullable<typeof role> => role !== null),
      ),
    ),
  ];
  if (effectiveRoles.length === 0) {
    throw new NotFoundException('Course material not found');
  }
  if (params.requireOwner) {
    assertCourseMaterialOwner(
      material.uploaded_by,
      params.userId,
      effectiveRoles,
    );
  }
  return material;
}

export function lmsMaterialIdentityWhere(material: {
  id: string;
  tenant_id: string;
  organization_id: string;
}) {
  return {
    id: material.id,
    tenant_id: material.tenant_id,
    organization_id: material.organization_id,
  };
}
