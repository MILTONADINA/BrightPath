import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';

export async function lockTransferSchools(
  tx: Prisma.TransactionClient,
  tenant: string,
  source: string,
  destination: string,
) {
  for (const id of [source.toLowerCase(), destination.toLowerCase()].sort()) {
    await lockSchoolGrants(tx, tenant, id);
  }
}

// A school administrator is issued by the platform, not by the school.
// No lower bound on effective_from: scheduled grants must end too.
export async function revokeTransferGrants(
  tx: Prisma.TransactionClient,
  tenant: string,
  school: string,
  person: string,
  actor: string,
  digest: string,
  at: Date,
) {
  const grants = await tx.$queryRaw<
    { id: string; version: number }[]
  >(Prisma.sql`
    SELECT g.id, g.version FROM public.access_grants g
    WHERE g.tenant_id = ${tenant}::uuid AND g.organization_id = ${school}::uuid
      AND g.principal_id = ${person}::uuid AND g.scope_kind = 'SCHOOL'
      AND g.status = 'ACTIVE' AND g.role IS DISTINCT FROM 'school_administrator'
      AND (g.effective_to IS NULL OR g.effective_to > ${at})
      AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
        WHERE r.tenant_id = g.tenant_id AND r.organization_id = g.organization_id AND r.grant_id = g.id)`);
  for (const grant of grants) {
    const fact = {
      tenant_id: tenant,
      organization_id: school,
      grant_id: grant.id,
      intent_id: randomUUID(),
      request_digest: digest,
      reason: 'transferred',
    };
    await tx.access_grant_revocations.create({
      data: { ...fact, revoked_by: actor, revoked_at: at },
    });
    await tx.access_grant_events.create({
      data: {
        ...fact,
        kind: 'REVOKED',
        actor_id: actor,
        effective_at: at,
        from_version: grant.version,
        to_version: grant.version,
      },
    });
  }
}
