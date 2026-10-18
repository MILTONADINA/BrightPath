import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { APP_ROLES, normalizeRole } from '../auth/app-roles';
import {
  resolveActorRoleRows,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

const CONSENT_BATCH_ROLES: ReadonlySet<string> = new Set([
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
]);

/**
 * Read active consents only for users in an organization where the caller's
 * ADMIN/PRINCIPAL capability actually applies. The role and organization must
 * come from the same user_roles row (INV-TENANCY-002).
 */
export async function findScopedActiveConsentUserIds(
  prisma: PrismaService,
  actorUserId: string,
  tenantId: string,
  userIds: string[],
  consentType: string,
): Promise<Array<{ user_id: string }>> {
  const acceptedRows = (
    await resolveActorRoleRows(prisma, tenantId, actorUserId)
  ).filter((row) => {
    const role = normalizeRole(row.role);
    return role !== null && CONSENT_BATCH_ROLES.has(role);
  });
  if (acceptedRows.length === 0) {
    throw new ForbiddenException(
      'Consent batch access requires an authorized role',
    );
  }

  const scope = scopeFromRoleRows(acceptedRows);
  const organizationFilter = scope.tenantWide
    ? Prisma.empty
    : Prisma.sql`
        AND EXISTS (
          SELECT 1 FROM public.user_roles AS target_membership
          WHERE target_membership.user_id = consent.user_id
            AND target_membership.tenant_id = ${tenantId}::uuid
            AND target_membership.organization_id = ANY(${scope.organizationIds}::uuid[])
        )
      `;

  return prisma.$queryRaw<Array<{ user_id: string }>>(Prisma.sql`
    SELECT consent.user_id FROM public.data_processing_consents AS consent
    WHERE consent.user_id = ANY(${userIds}::uuid[])
      AND consent.consent_type = ${consentType}
      AND consent.tenant_id = ${tenantId}::uuid
      AND consent.granted = true
      AND consent.revoked_at IS NULL
      ${organizationFilter}
  `);
}
