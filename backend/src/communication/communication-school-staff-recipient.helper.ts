import { PrismaService } from '../prisma/prisma.service';
import { BROADCAST_EXCLUDED_STATUSES } from './communication-broadcast-dispatch.util';

/** Materialize active staff whose effective role and profile belong to a school. */
export async function resolveSchoolStaffRecipientIds(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  staffRoles: readonly string[],
): Promise<string[]> {
  const rows = await prisma.user_roles.findMany({
    // INV-TRUTH-004: complete distinct fan-out; no pre-dedup row cap.
    where: {
      tenant_id: tenantId,
      role: { in: [...staffRoles] },
      OR: [{ organization_id: organizationId }, { organization_id: null }],
    },
    select: { user_id: true },
    distinct: ['user_id'],
    // prisma-scan-allow-unbounded: finite role set + DISTINCT recipient ids.
  });
  const ids = [...new Set(rows.map((row) => row.user_id))];
  if (ids.length === 0) return [];
  const profiles = await prisma.profiles.findMany({
    // prisma-scan-allow-unbounded: bounded by the resolved staff id in-list.
    where: {
      id: { in: ids },
      tenant_id: tenantId,
      organization_id: organizationId,
      status: { notIn: BROADCAST_EXCLUDED_STATUSES },
      archived_at: null,
    },
    select: { id: true },
    take: ids.length,
  });
  return profiles.map((profile) => profile.id);
}
