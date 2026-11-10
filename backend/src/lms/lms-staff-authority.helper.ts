import { createHash } from 'node:crypto';
import {
  type ActorRoleRow,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';

/**
 * Version token of the authoring authority a staff member holds in one school:
 * a digest of the sorted authoring roles effective there (tenant-wide rows plus
 * that school's rows). It changes when a role is added, removed or re-scoped.
 * Null means the staff member has no authoring authority in the school at all.
 */
export function staffAuthorityVersion(
  rows: readonly ActorRoleRow[],
  organizationId: string,
): string | null {
  const effective = rolesEffectiveInOrganization(
    roleRowsAuthorizingCapabilities(rows, LMS_MATERIAL_AUTHOR_ROLES),
    organizationId,
  );
  if (effective.length === 0) return null;
  const digest = createHash('sha256')
    .update([...effective].sort().join('|'))
    .digest('hex');
  return `sa1:${digest.slice(0, 16)}`;
}

/** Read the staff member's CURRENT authority version in the school (tenant-scoped). */
export async function currentStaffAuthorityVersion(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  organizationId: string,
): Promise<string | null> {
  return staffAuthorityVersion(
    await resolveActorRoleRows(prisma, tenantId, userId),
    organizationId,
  );
}
