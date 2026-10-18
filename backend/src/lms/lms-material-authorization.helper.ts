import { NotFoundException } from '@nestjs/common';
import {
  APP_ROLES,
  type AppRole,
  expandRoleImplications,
  normalizeRole,
} from '../auth/app-roles';
import { materialAccessWhereForCaller } from './lms-material-access.helper';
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
            LMS_MATERIAL_AUTHOR_ROLES,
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

/**
 * Read authorization for ONE material (the INV-STORAGE-006 download): staff
 * authority over the material's school, or a learner (student / parent) to
 * whom it is visible — published and targeted at an enrolled class or course
 * of the caller or a linked child, exactly the list-read predicate. Anyone
 * else gets the same 404 as a missing material.
 */
export async function authorizeLmsMaterialRead(
  prisma: PrismaService,
  params: {
    materialId: string;
    tenantId: string;
    userId: string;
    userRoles: readonly AppRole[];
    authorizedRoleRows: readonly ActorRoleRow[];
  },
) {
  try {
    return await authorizeLmsMaterialTarget(prisma, {
      ...params,
      requireOwner: false,
    });
  } catch (error) {
    if (!(error instanceof NotFoundException)) throw error;
  }
  const learnerRoles = params.userRoles.filter(
    (role) => role === APP_ROLES.STUDENT || role === APP_ROLES.PARENT,
  );
  if (!params.userId || learnerRoles.length === 0) {
    throw new NotFoundException('Course material not found');
  }
  const access = await materialAccessWhereForCaller(
    prisma,
    params.userId,
    params.tenantId,
    learnerRoles,
  );
  const material =
    access.length === 0
      ? null
      : await prisma.course_materials.findFirst({
          where: {
            id: params.materialId,
            tenant_id: params.tenantId,
            AND: [{ OR: access }],
          },
        });
  if (!material) throw new NotFoundException('Course material not found');
  return material;
}
