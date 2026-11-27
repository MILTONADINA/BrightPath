import { Prisma } from '@prisma/client';
import { normalizeRole, type AppRole } from '../auth/app-roles';
import type { PrismaService } from '../prisma/prisma.service';
import {
  rolesEffectiveInOrganization,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import {
  buildAudienceWhere,
  nonStaffFallbackAudienceWhere,
} from './announcement-audience.guard';
import { isAnnouncementStaff } from './announcement-visibility';

interface ViewerWhereOptions {
  tenantId: string;
  userId?: string;
  roleRows: readonly ActorRoleRow[];
  requestedAudience?: string;
  now?: Date;
}

function normalizedRoles(rows: readonly ActorRoleRow[]): AppRole[] {
  return rows
    .map((row) => normalizeRole(row.role))
    .filter((role): role is AppRole => role !== null);
}

async function organizationBranch(
  prisma: PrismaService,
  opts: ViewerWhereOptions,
  organizationId: string | undefined,
): Promise<Prisma.announcementsWhereInput> {
  const effectiveRoles = rolesEffectiveInOrganization(
    opts.roleRows,
    organizationId,
  );
  const effectiveRows = effectiveRoles.map((role) => ({
    role,
    organization_id: organizationId ?? null,
  }));
  const staff = isAnnouncementStaff(normalizedRoles(effectiveRows));
  const now = opts.now ?? new Date();
  const audience = staff
    ? opts.requestedAudience
      ? { target_audience: opts.requestedAudience }
      : {}
    : opts.userId
      ? await buildAudienceWhere(prisma, {
          userId: opts.userId,
          tenantId: opts.tenantId,
          isStaff: false,
          requestedAudience: opts.requestedAudience,
          now,
          roleRows: effectiveRows,
          organizationId,
        })
      : nonStaffFallbackAudienceWhere(now);
  return {
    organization_id: organizationId ? organizationId : { not: null },
    ...audience,
    ...(staff ? {} : { is_published: true, publish_at: { lte: now } }),
  };
}

/**
 * Build one visibility branch per organization. A role can affect only the
 * branch carrying that same role row's organization_id. Tenant-wide rows get
 * one all-organizations branch; explicitly scoped rows can only augment their
 * own organization's branch. Legacy NULL-owned announcement rows never match.
 */
export async function announcementViewerWhere(
  prisma: PrismaService,
  opts: ViewerWhereOptions,
): Promise<Prisma.announcementsWhereInput> {
  if (opts.roleRows.length === 0) {
    return { organization_id: { in: [] } };
  }
  const branches: Prisma.announcementsWhereInput[] = [];
  if (opts.roleRows.some((row) => row.organization_id == null)) {
    branches.push(await organizationBranch(prisma, opts, undefined));
  }
  const organizationIds = [
    ...new Set(
      opts.roleRows
        .map((row) => row.organization_id)
        .filter((id): id is string => typeof id === 'string'),
    ),
  ];
  for (const organizationId of organizationIds) {
    branches.push(await organizationBranch(prisma, opts, organizationId));
  }
  return branches.length === 1 ? branches[0] : { OR: branches };
}
