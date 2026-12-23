import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { APP_ROLES, isValidRole, normalizeRole } from '../auth/app-roles';
import { isSchoolRole } from '../auth/role-grants/first-school-role.catalogue';
import {
  grantorAuthorized,
  lockSchoolGrants,
} from '../auth/role-grants/role-grant-rules.helper';
import {
  liveSchoolRoleGrants,
  liveTenantSchoolRoleGrantRead,
} from '../auth/role-grants/role-grant.resolver';
import { assertActorCanMutateRole } from '../auth/role-mutation-policy';
import { rolesGrantIdentityCapability } from '../common/capabilities/identity.capabilities';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
  scopeFromRoleRows,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import { USER_ROLE_ADMINISTRATION_ROLES } from '../users/user-role-admin-authority.helper';
import {
  aboveOwnAuthority,
  accountNotFound,
  lastAdministrator,
  statusEdgeForbidden,
} from './identity-account-status-refusals.helper';

/**
 * Who may change whose status (INV-TENANCY-001, INV-TENANCY-002).
 * `profiles.status` is ONE value per identity, so the change reaches every
 * place the identity can act. It is therefore allowed only when all of that
 * reach is inside the actor's own authority.
 */

const SCHOOL_PAGE = 100;

/** One `user_roles` row (`role`) or live `access_grants` row (`grant`). */
interface SubjectGrant {
  source: 'role' | 'grant';
  organization_id: string | null;
  role: string | null;
}

const holdsStatusCapability = (role: string): boolean =>
  rolesGrantIdentityCapability(
    [normalizeRole(role) ?? role],
    'account.status.transition',
  );

/**
 * The actor's authority: only the rows whose OWN role holds the capability
 * donate a school (INV-TENANCY-002). A canonical school administrator grant is
 * such a row at its school, with the ceiling of the school `admin` role (the
 * table keeps every SCHOOL grant at exactly one school). An incomplete grant
 * read only narrows the authority.
 */
async function actorAuthorityRows(
  db: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
): Promise<ActorRoleRow[]> {
  const legacy = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(db, tenantId, actorId),
    USER_ROLE_ADMINISTRATION_ROLES,
  ).filter((row) => holdsStatusCapability(row.role));
  const { rows: grants } = await liveTenantSchoolRoleGrantRead(db, {
    tenantId,
    principalId: actorId,
    roles: ['school_administrator'],
    now: new Date(),
  });
  const granted = holdsStatusCapability('school_administrator')
    ? grants.map((g) => ({
        role: APP_ROLES.ADMIN,
        organization_id: g.organization_id,
      }))
    : [];
  const rows = [...legacy, ...granted];
  if (rows.length === 0) {
    throw new ForbiddenException('This action is not permitted.');
  }
  return rows;
}

/**
 * The subject's role rows and canonical grants, live and scheduled, in the
 * caller's tenant ONLY. Revoked and expired grants are not authority.
 */
function subjectGrantsHere(
  db: Prisma.TransactionClient,
  tenantId: string,
  subjectId: string,
): Promise<SubjectGrant[]> {
  return db.$queryRaw<SubjectGrant[]>(Prisma.sql`
    SELECT 'role' AS source, u.organization_id, u.role::text AS role
      FROM public.user_roles u
     WHERE u.tenant_id = ${tenantId}::uuid AND u.user_id = ${subjectId}::uuid
    UNION ALL
    SELECT 'grant' AS source, a.organization_id, a.role::text
      FROM public.access_grants a
     WHERE a.tenant_id = ${tenantId}::uuid AND a.principal_id = ${subjectId}::uuid
       AND a.status = 'ACTIVE'
       AND (a.effective_to IS NULL OR a.effective_to > statement_timestamp())
       AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
         WHERE r.tenant_id = a.tenant_id AND r.grant_id = a.id)`);
}

/**
 * NOT YET SANCTIONED (INV-TENANCY-001): a cross-tenant read that selects the
 * response, outside the four flows of the closed IDENTITY_LIFECYCLE class.
 * Without it a tenant administrator would change an identity that also acts in
 * another tenant. One boolean leaves the database. It is raw SQL, so
 * check-tenancy-invariants does not judge it; the clause owner must decide it
 * before any status edge is admitted.
 */
async function reachesElsewhere(
  db: Prisma.TransactionClient,
  tenantId: string,
  subjectId: string,
): Promise<boolean> {
  const [row] = await db.$queryRaw<{ reaches_elsewhere: boolean }[]>(Prisma.sql`
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles u
       WHERE u.user_id = ${subjectId}::uuid
         AND u.tenant_id IS DISTINCT FROM ${tenantId}::uuid
      UNION ALL
      SELECT 1 FROM public.access_grants a
       WHERE a.principal_id = ${subjectId}::uuid
         AND a.tenant_id IS DISTINCT FROM ${tenantId}::uuid
         AND a.status = 'ACTIVE'
         AND (a.effective_to IS NULL OR a.effective_to > statement_timestamp())
         AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
           WHERE r.tenant_id = a.tenant_id AND r.grant_id = a.id)
         AND NOT EXISTS (SELECT 1 FROM public.platform_grant_revocations r
           WHERE r.grant_id = a.id)
    ) AS reaches_elsewhere`);
  return row.reaches_elsewhere;
}

/** A school-scoped actor sees only an account wholly inside their schools. */
function assertWhollyInScope(
  actorRows: ActorRoleRow[],
  here: SubjectGrant[],
): void {
  const scope = scopeFromRoleRows(actorRows);
  if (scope.tenantWide) return;
  const inside =
    here.length > 0 &&
    here.every(
      (grant) =>
        grant.organization_id !== null &&
        scope.organizationIds.includes(grant.organization_id),
    );
  if (!inside) throw accountNotFound();
}

/** The school scope alone, for the routed refusal path. */
export async function assertAccountInActorScope(
  db: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
  subjectId: string,
): Promise<void> {
  const actorRows = await actorAuthorityRows(db, tenantId, actorId);
  if (scopeFromRoleRows(actorRows).tenantWide) return;
  assertWhollyInScope(
    actorRows,
    await subjectGrantsHere(db, tenantId, subjectId),
  );
}

/**
 * A legacy role is judged by the role ceiling; a canonical grant by its own
 * closed grantors (ROLE_GRANTORS). An unknown role in either is refused.
 */
async function assertMayMutate(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
  actorRows: ActorRoleRow[],
  grant: SubjectGrant,
): Promise<void> {
  const { role, organization_id: organizationId } = grant;
  if (role === null) return;
  if (grant.source === 'role') {
    if (!isValidRole(role)) throw aboveOwnAuthority();
    assertActorCanMutateRole(
      rolesEffectiveInOrganization(actorRows, organizationId),
      role,
    );
    return;
  }
  if (!isSchoolRole(role) || organizationId === null) throw aboveOwnAuthority();
  const grantor = await grantorAuthorized(tx, {
    actorId,
    role,
    tenantId,
    organizationId,
    sessionTenantId: tenantId,
    now: new Date(),
  });
  if (!grantor) throw aboveOwnAuthority();
}

/**
 * Refuses unless the actor administers users where the subject is: a
 * school-scoped actor only an account wholly inside their schools (otherwise
 * the uniform not-found), and nobody an account holding access above their own
 * authority.
 *
 * Returns the two checks that run only for a new change: the subject's other
 * tenants (it answers as a forbidden edge, so it names no other tenant) and the
 * last school administrator.
 */
export async function assertActorMayChangeStatus(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
  subjectId: string,
) {
  const actorRows = await actorAuthorityRows(tx, tenantId, actorId);
  const here = await subjectGrantsHere(tx, tenantId, subjectId);
  assertWhollyInScope(actorRows, here);
  for (const grant of here) {
    await assertMayMutate(tx, tenantId, actorId, actorRows, grant);
  }
  return {
    assertNoReachElsewhere: async () => {
      if (await reachesElsewhere(tx, tenantId, subjectId)) {
        throw statusEdgeForbidden();
      }
    },
    assertAnAdministratorRemains: () =>
      assertAnActiveAdministratorRemains(tx, tenantId, subjectId, here),
  };
}

/**
 * The revocation guard (role-grant-revoke.helper.ts) applied to loss of access:
 * a school keeps a current school administrator who can act. The caller holds
 * the school's grant lock.
 */
async function assertAnActiveAdministratorRemains(
  tx: Prisma.TransactionClient,
  tenantId: string,
  subjectId: string,
  here: SubjectGrant[],
): Promise<void> {
  const schools = here.flatMap((grant) =>
    grant.source === 'grant' &&
    grant.role === 'school_administrator' &&
    grant.organization_id !== null
      ? [grant.organization_id]
      : [],
  );
  for (const organizationId of schools) {
    const admins = await liveSchoolRoleGrants(tx, {
      tenantId,
      organizationId,
      roles: ['school_administrator'],
      now: new Date(),
    });
    // A scheduled grant makes nobody an administrator yet.
    if (!admins.some((g) => g.principal_id === subjectId)) continue;
    const others = admins
      .map((g) => g.principal_id)
      .filter((id) => id !== subjectId);
    const successor = await tx.profiles.findFirst({
      where: { tenant_id: tenantId, id: { in: others }, status: 'active' },
      select: { id: true },
    });
    if (!successor) throw lastAdministrator();
  }
}

/**
 * The locks under which the subject's authority is read and then changed. First
 * the lock the canonical grant issuer and revoker take, for each school of the
 * tenant, so no school grant is issued or revoked here before the commit. Then
 * the subject's identity row, which every `user_roles` and `access_grants`
 * write locks in any tenant (lock_profile_membership_identity), so the reach
 * check cannot miss one. That order is the issuer's: school, then identity.
 */
export async function lockSubjectAuthority(
  tx: Prisma.TransactionClient,
  tenantId: string,
  subjectId: string,
): Promise<void> {
  // Every school is locked, a bounded page at a time, in one lock order.
  let after: string | undefined;
  do {
    const schools: { id: string }[] = await tx.organizations.findMany({
      where: {
        tenant_id: tenantId,
        type: 'school',
        ...(after ? { id: { gt: after } } : {}),
      },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: SCHOOL_PAGE,
    });
    for (const school of schools) {
      await lockSchoolGrants(tx, tenantId, school.id);
    }
    after =
      schools.length === SCHOOL_PAGE ? schools[SCHOOL_PAGE - 1].id : undefined;
  } while (after);
  await tx.$queryRaw(Prisma.sql`
    SELECT id FROM auth.users WHERE id = ${subjectId}::uuid FOR UPDATE`);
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
