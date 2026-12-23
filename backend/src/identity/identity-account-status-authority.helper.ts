import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertActorCanMutateRole } from '../auth/role-mutation-policy';
import {
  rolesEffectiveInOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { resolveUserRoleAdminRows } from '../users/user-role-admin-authority.helper';
import {
  accountNotFound,
  statusEdgeForbidden,
} from './identity-account-status-check.helper';

/**
 * Who may change whose status (INV-TENANCY-001, class IDENTITY_LIFECYCLE, and
 * INV-TENANCY-002). `profiles.status` is ONE value per identity, so the change
 * reaches every place the identity can act. It is therefore allowed only when
 * all of that reach is inside the actor's own authority.
 */

interface Grant {
  here: boolean;
  organization_id: string | null;
  role: string | null;
}

/**
 * IDENTITY_LIFECYCLE cross-tenant read (INV-TENANCY-001): the subject's role
 * rows and canonical grants, live and scheduled, in EVERY tenant. Outside the
 * caller's tenant only `here = false` leaves the database: no other tenant,
 * school or role is read back. It is raw SQL, so
 * check-tenancy-invariants does not judge it.
 */
async function grantsEverywhere(
  tx: Prisma.TransactionClient,
  tenantId: string,
  subjectId: string,
): Promise<Grant[]> {
  return tx.$queryRaw<Grant[]>(Prisma.sql`
    SELECT DISTINCT
           g.tenant_id IS NOT DISTINCT FROM ${tenantId}::uuid AS here,
           CASE WHEN g.tenant_id = ${tenantId}::uuid
                THEN g.organization_id END AS organization_id,
           CASE WHEN g.tenant_id = ${tenantId}::uuid THEN g.role END AS role
      FROM (
        SELECT u.tenant_id, u.organization_id, u.role::text AS role
          FROM public.user_roles u
         WHERE u.user_id = ${subjectId}::uuid
        UNION ALL
        SELECT a.tenant_id, a.organization_id, a.role::text
          FROM public.access_grants a
         WHERE a.principal_id = ${subjectId}::uuid AND a.status = 'ACTIVE'
           AND (a.effective_to IS NULL OR a.effective_to > statement_timestamp())
           AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
             WHERE r.tenant_id = a.tenant_id AND r.grant_id = a.id)
           AND NOT EXISTS (SELECT 1 FROM public.platform_grant_revocations r
             WHERE r.grant_id = a.id)
      ) g`);
}

/**
 * Refuses unless the actor administers users where the subject is: a
 * school-scoped actor only an account wholly inside their schools (otherwise
 * the uniform not-found), and nobody an account holding a role above their
 * own ceiling.
 *
 * Returns the check on the subject's other tenants, which runs only for a new
 * change: it answers as a forbidden edge, so it names no other tenant.
 */
export async function assertActorMayChangeStatus(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
  subjectId: string,
): Promise<{ assertNoReachElsewhere: () => void }> {
  const actorRows = await resolveUserRoleAdminRows(tx, tenantId, actorId);
  const scope = scopeFromRoleRows(actorRows);
  const grants = await grantsEverywhere(tx, tenantId, subjectId);
  const here = grants.filter((grant) => grant.here);
  if (
    !scope.tenantWide &&
    !(
      here.length > 0 &&
      here.every(
        (grant) =>
          grant.organization_id !== null &&
          scope.organizationIds.includes(grant.organization_id),
      )
    )
  ) {
    throw accountNotFound();
  }
  for (const grant of here) {
    if (grant.role === null) continue;
    assertActorCanMutateRole(
      rolesEffectiveInOrganization(actorRows, grant.organization_id),
      grant.role,
    );
  }
  return {
    assertNoReachElsewhere: () => {
      if (grants.some((grant) => !grant.here)) throw statusEdgeForbidden();
    },
  };
}

/**
 * AC9, on top of the owner continuity guard, which counts any owner row. An
 * owner who cannot act is no successor, so two owners cannot lock the tenant
 * out by suspending each other. Call it after that guard: it holds the
 * tenant's owner lock, so this read sees every earlier commit.
 */
export async function assertAnActiveOwnerRemains(
  tx: Prisma.TransactionClient,
  tenantId: string,
  subjectId: string,
): Promise<void> {
  const [row] = await tx.$queryRaw<{ last_active_owner: boolean }[]>(Prisma.sql`
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles s
       WHERE s.tenant_id = ${tenantId}::uuid AND s.user_id = ${subjectId}::uuid
         AND lower(btrim(s.role)) IN ('owner', 'school_owner')
    ) AND NOT EXISTS (
      SELECT 1 FROM public.user_roles r
        JOIN public.profiles p ON p.id = r.user_id AND p.tenant_id = r.tenant_id
       WHERE r.tenant_id = ${tenantId}::uuid AND r.user_id <> ${subjectId}::uuid
         AND lower(btrim(r.role)) IN ('owner', 'school_owner')
         AND p.status = 'active'
    ) AS last_active_owner`);
  if (row.last_active_owner) {
    throw new ConflictException(
      'Assign another owner before removing the final owner',
    );
  }
}
