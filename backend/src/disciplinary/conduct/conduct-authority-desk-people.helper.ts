import { SCHOOL_ROLES } from '../../auth/role-grants/first-school-role.catalogue';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ConductDeskPersonDto } from './conduct-authority-desk.dto';

const MATCHES = 50;
const PEOPLE = 20;

/** Active staff of exactly this school whose name matches, the caller excluded.
 * A pick list only: every ceremony decides its recipient again (FR-022).
 */
export async function searchSchoolStaff(
  prisma: PrismaService,
  scope: {
    tenantId: string;
    organizationId: string;
    selfId: string;
    at: Date;
  },
  q: string,
): Promise<{ people: ConductDeskPersonDto[]; truncated: boolean }> {
  const { tenantId, organizationId, at } = scope;
  const found = await prisma.profiles.findMany({
    where: {
      tenant_id: tenantId,
      archived_at: null,
      id: { not: scope.selfId },
      full_name: { contains: q, mode: 'insensitive' },
      OR: [{ status: null }, { status: 'active' }],
    },
    select: { id: true, full_name: true },
    orderBy: [{ full_name: 'asc' }, { id: 'asc' }],
    take: MATCHES + 1,
  });
  const ids = found.slice(0, MATCHES).map((person) => person.id);
  if (ids.length === 0) return { people: [], truncated: false };
  const users = await prisma.public_users.findMany({
    where: { tenant_id: tenantId, id: { in: ids }, status: 'active' },
    select: { id: true },
    take: MATCHES,
  });
  const rows = await prisma.user_roles.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      user_id: { in: ids },
    },
    select: { user_id: true },
    take: 500,
  });
  const grants = await prisma.access_grants.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      scope_kind: 'SCHOOL',
      principal_id: { in: ids },
      role: { in: [...SCHOOL_ROLES] },
      status: 'ACTIVE',
      effective_from: { lte: at },
      OR: [{ effective_to: null }, { effective_to: { gt: at } }],
    },
    select: { id: true, principal_id: true },
    take: 500,
  });
  const revoked = grants.length
    ? await prisma.access_grant_revocations.findMany({
        where: {
          tenant_id: tenantId,
          grant_id: { in: grants.map((grant) => grant.id) },
        },
        select: { grant_id: true },
        take: grants.length,
      })
    : [];
  const ended = new Set(revoked.map((fact) => fact.grant_id));
  const members = new Set([
    ...rows.map((row) => row.user_id),
    ...grants
      .filter((grant) => !ended.has(grant.id))
      .map((grant) => grant.principal_id),
  ]);
  const active = new Set(users.map((user) => user.id));
  const staff = found
    .filter((person) => active.has(person.id) && members.has(person.id))
    .map((person) => ({ id: person.id, display_name: person.full_name }));
  return {
    people: staff.slice(0, PEOPLE),
    truncated: found.length > MATCHES || staff.length > PEOPLE,
  };
}
