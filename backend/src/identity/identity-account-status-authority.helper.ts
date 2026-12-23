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
  tenant_id: string | null;
  organization_id: string | null;
  role: string | null;
}

/**
 * The subject's role rows and canonical grants in EVERY tenant: live and
 * scheduled ones. A deliberate cross-tenant read; nothing in it is returned
 * or recorded for the actor.
 */
async function grantsEverywhere(
  tx: Prisma.TransactionClient,
  subjectId: string,
): Promise<Grant[]> {
  const labels = await tx.user_roles.findMany({
    // prisma-scan-allow-unbounded: an authorization decision needs every grant;
    // DISTINCT bounds it by tenants × schools × the finite role catalogue.
    where: { user_id: subjectId },
    select: { tenant_id: true, organization_id: true, role: true },
    distinct: ['tenant_id', 'organization_id', 'role'],
  });
  const canonical = await tx.$queryRaw<Grant[]>(Prisma.sql`
    SELECT DISTINCT g.tenant_id, g.organization_id, g.role
      FROM public.access_grants g
     WHERE g.principal_id = ${subjectId}::uuid AND g.status = 'ACTIVE'
       AND (g.effective_to IS NULL OR g.effective_to > statement_timestamp())
       AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
         WHERE r.tenant_id = g.tenant_id AND r.grant_id = g.id)
       AND NOT EXISTS (SELECT 1 FROM public.platform_grant_revocations r
         WHERE r.grant_id = g.id)`);
  return [...labels, ...canonical];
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
  const grants = await grantsEverywhere(tx, subjectId);
  const here = grants.filter((grant) => grant.tenant_id === tenantId);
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
      if (grants.length !== here.length) throw statusEdgeForbidden();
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
