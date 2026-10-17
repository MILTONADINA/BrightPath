import { PrismaService } from '../prisma/prisma.service';
import {
  BROADCAST_EXCLUDED_STATUSES,
  collectPagedIds,
} from './communication-broadcast-dispatch.util';

/**
 * Resolve the audience to a de-duplicated set of school-scoped user ids.
 *
 * A broadcast targets the caller's authorized school, so we cursor-page the
 * full result set
 * (no audience-wide `take` cap) — otherwise every recipient past the cap is
 * silently dropped from both recipient_count AND actual delivery. Each page is
 * itself a bounded findMany, so there is no unbounded scan.
 */
export async function resolveBroadcastRecipients(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  type: string,
  filterIds: string[],
): Promise<string[]> {
  if (type === 'all') {
    return collectPagedIds(
      (cursor, take) =>
        prisma.profiles.findMany({
          // Exclude deactivated/suspended/archived accounts — a disabled
          // user must not be notified. `status` defaults to 'active';
          // archived_at scopes out soft-archived rows.
          // R76: KEYSET (id > cursor) — profiles are HARD-deleted, so a
          // Prisma `cursor` pointing at a deleted boundary row returns []
          // and silently truncates the broadcast audience mid-run.
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            status: { notIn: BROADCAST_EXCLUDED_STATUSES },
            archived_at: null,
            ...(cursor ? { id: { gt: cursor } } : {}),
          },
          select: { id: true },
          orderBy: { id: 'asc' },
          take,
        }),
      (r) => r.id,
    );
  }
  if (type === 'role' && filterIds.length) {
    const ids = await collectPagedIds(
      (cursor, take) =>
        prisma.user_roles.findMany({
          where: {
            tenant_id: tenantId,
            // A NULL role is the repository's canonical tenant-wide grant and
            // is therefore effective inside this school too. The matching
            // profile below still has to belong to this exact organization.
            OR: [
              { organization_id: organizationId },
              { organization_id: null },
            ],
            role: { in: filterIds },
            ...(cursor ? { id: { gt: cursor } } : {}),
          },
          select: { id: true, user_id: true },
          orderBy: { id: 'asc' },
          take,
        }),
      (r) => r.user_id,
    );
    // R69: user_roles has no status; exclude suspended/archived recipients so
    // a deactivated parent/student doesn't still receive the broadcast — the
    // sibling type==='all' branch applies the same profiles-status filter.
    const active = await prisma.profiles.findMany({
      // prisma-scan-allow-unbounded: bounded by the already-resolved id in-list
      // (the role audience) — the status/archived filter must visit them all.
      where: {
        id: { in: [...new Set(ids)] },
        tenant_id: tenantId,
        organization_id: organizationId,
        status: { notIn: BROADCAST_EXCLUDED_STATUSES },
        archived_at: null,
      },
      select: { id: true },
    });
    return active.map((p) => p.id);
  }
  // Validate explicit ids here too: the returned length is persisted as the
  // recipient_count, so relying only on downstream delivery validation made a
  // foreign UUID inflate the audit log and caller-visible audience count.
  const uniqueIds = [...new Set(filterIds)];
  if (!uniqueIds.length) return [];
  const active = await prisma.profiles.findMany({
    // prisma-scan-allow-unbounded: bounded by the caller's explicit id in-list.
    where: {
      id: { in: uniqueIds },
      tenant_id: tenantId,
      organization_id: organizationId,
      status: { notIn: BROADCAST_EXCLUDED_STATUSES },
      archived_at: null,
    },
    select: { id: true },
    take: uniqueIds.length,
  });
  return active.map((profile) => profile.id);
}
