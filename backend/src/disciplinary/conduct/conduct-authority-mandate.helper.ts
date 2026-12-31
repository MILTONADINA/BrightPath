import { nominations } from '../../approver-grants/approver-grants-read.helper';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import type { PrismaService } from '../../prisma/prisma.service';

export interface ConductReader {
  tenantId: string;
  userId: string;
}

/**
 * What a ceremony must quote, so the named person types no identifier: their
 * own live nomination of this family and the school's policy in force. Read
 * only for the reader; the write re-checks every value under lock (FR-022).
 */
export async function conductCeremonyMandate(
  prisma: PrismaService,
  reader: ConductReader,
  organizationId: string,
  family: ApproverFamily,
  at: Date,
) {
  const own = await nominations(prisma, {
    tenantId: reader.tenantId,
    organizationId,
    family,
    personId: reader.userId,
    at,
  });
  const grant = own.find((row) => row.granted_by !== reader.userId);
  if (!grant) return null;
  const policy = await prisma.conduct_policy_versions.findFirst({
    where: {
      tenant_id: reader.tenantId,
      organization_id: organizationId,
      effective_from: { lte: at },
      OR: [{ effective_until: null }, { effective_until: { gt: at } }],
    },
    orderBy: [{ effective_from: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });
  return {
    authority_grant_id: grant.id,
    authority_version: grant.version,
    policy_version_id: policy?.id ?? null,
    mfa_required: grant.mfa_condition === 'REQUIRED',
  };
}

/** Display names of the listed people, inside the reader's tenant only. */
export async function conductPersonNames(
  prisma: PrismaService,
  tenantId: string,
  ids: readonly string[],
): Promise<Map<string, string>> {
  const wanted = [...new Set(ids)];
  if (wanted.length === 0) return new Map();
  const people = await prisma.public_users.findMany({
    where: { id: { in: wanted }, tenant_id: tenantId },
    select: { id: true, first_name: true, last_name: true },
    take: wanted.length,
  });
  return new Map(
    people.map((p) => [p.id, `${p.first_name} ${p.last_name}`.trim()]),
  );
}
