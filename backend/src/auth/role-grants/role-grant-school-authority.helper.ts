import { Prisma } from '@prisma/client';
import type { RoleGrantActor } from './role-grant-rules.helper';

/** Shared live authority predicate; callers supply the exact target scope. */
export function schoolGrantAuthority(
  actor: RoleGrantActor,
  tenant: Prisma.Sql,
  school: Prisma.Sql,
  now: Date,
): Prisma.Sql {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM public.access_grants a
    WHERE a.tenant_id = ${actor.tenantId}::uuid AND a.tenant_id = ${tenant}
      AND a.organization_id = ${school} AND a.scope_kind = 'SCHOOL'
      AND a.principal_id = ${actor.principalId}::uuid AND a.role = 'school_administrator'
      AND a.status = 'ACTIVE' AND a.effective_from <= ${now}
      AND (a.effective_to IS NULL OR a.effective_to > ${now})
      AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations ar
        WHERE ar.tenant_id = a.tenant_id AND ar.organization_id = a.organization_id AND ar.grant_id = a.id)
  )`;
}
