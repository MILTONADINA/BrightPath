import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';
import {
  scopeCoversOrganization,
  scopeFromRoleRows,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import {
  ANNOUNCEMENTS_UNAPPLIED_OMIT,
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';

const ANNOUNCEMENT_ORGANIZATION_OWNERSHIP =
  'Announcement organization ownership';

/** Legacy NULL rows are intentionally absent even for tenant-wide viewers. */
export function announcementOrganizationWhere(
  roleRows: readonly ActorRoleRow[],
): Prisma.announcementsWhereInput {
  if (roleRows.length === 0) {
    return { organization_id: { in: [] } };
  }
  const scope = scopeFromRoleRows(roleRows);
  return scope.tenantWide
    ? { organization_id: { not: null } }
    : { organization_id: { in: scope.organizationIds } };
}

/** Derive a create target from server-held actor context and capability rows. */
export async function resolveAnnouncementCreateOrganization(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  roleRows: readonly ActorRoleRow[],
): Promise<string> {
  if (!tenantId || !actorUserId || roleRows.length === 0) {
    throw new ForbiddenException(
      'Announcement organization context is required',
    );
  }
  const scope = scopeFromRoleRows(roleRows);
  const profile = await prisma.profiles.findFirst({
    where: { id: actorUserId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  const profileOrganization = profile?.organization_id ?? null;
  if (
    profileOrganization &&
    scopeCoversOrganization(scope, profileOrganization)
  ) {
    return profileOrganization;
  }
  if (!scope.tenantWide && scope.organizationIds.length === 1) {
    return scope.organizationIds[0];
  }
  if (scope.tenantWide) {
    const organizations = await prisma.organizations.findMany({
      where: { tenant_id: tenantId, is_active: { not: false } },
      select: { id: true },
      take: 2,
      orderBy: { id: 'asc' },
    });
    if (organizations.length === 1) return organizations[0].id;
  }
  throw new ForbiddenException(
    'Announcement organization cannot be derived unambiguously',
  );
}

export async function createOrganizationAnnouncement(
  prisma: PrismaService,
  data: Prisma.announcementsUncheckedCreateInput,
  actorUserId: string,
  roleRows: readonly ActorRoleRow[],
) {
  const profile = await prisma.profiles.findUnique({
    where: { id: actorUserId },
    select: { tenant_id: true },
  });
  const tenantId = profile?.tenant_id;
  if (!tenantId) {
    throw new ForbiddenException('User not found or no tenant assigned');
  }
  const organizationId = await resolveAnnouncementCreateOrganization(
    prisma,
    tenantId,
    actorUserId,
    roleRows,
  );
  if (data.target_class_id) {
    const targetClass = await prisma.classes.findFirst({
      where: {
        id: data.target_class_id,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      select: { id: true },
    });
    if (!targetClass) {
      throw new ForbiddenException(
        'Announcement target class is outside its organization',
      );
    }
  }
  return requireAppliedSchema(
    ANNOUNCEMENT_ORGANIZATION_OWNERSHIP,
    PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
    () =>
      prisma.announcements.create({
        data: {
          ...data,
          ...(typeof data.content === 'string' && {
            content: sanitizeStoredRichContent(data.content),
          }),
          tenant_id: tenantId,
          organization_id: organizationId,
          author_id: actorUserId,
        },
        omit: ANNOUNCEMENTS_UNAPPLIED_OMIT,
      }),
  );
}

type AnnouncementUpdate = {
  title?: string;
  content?: string;
  target_audience?: string;
  is_published?: boolean;
};

export async function updateOrganizationAnnouncement(
  prisma: PrismaService,
  id: string,
  data: AnnouncementUpdate,
  tenantId: string,
  roleRows: readonly ActorRoleRow[],
) {
  const update: Prisma.announcementsUpdateManyMutationInput = {};
  if (data.title !== undefined) update.title = data.title;
  if (data.content !== undefined) {
    update.content = sanitizeStoredRichContent(data.content);
  }
  if (data.target_audience !== undefined) {
    update.target_audience = data.target_audience;
  }
  if (data.is_published !== undefined) update.is_published = data.is_published;
  const where = {
    id,
    tenant_id: tenantId,
    ...announcementOrganizationWhere(roleRows),
  };
  return requireAppliedSchema(
    ANNOUNCEMENT_ORGANIZATION_OWNERSHIP,
    PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
    async () => {
      const result = await prisma.announcements.updateMany({
        where,
        data: update,
      });
      if (result.count !== 1) {
        throw new NotFoundException('Announcement not found');
      }
      const announcement = await prisma.announcements.findFirst({
        where,
        omit: ANNOUNCEMENTS_UNAPPLIED_OMIT,
      });
      if (!announcement) throw new NotFoundException('Announcement not found');
      return announcement;
    },
  );
}

export async function removeOrganizationAnnouncement(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  roleRows: readonly ActorRoleRow[],
) {
  return requireAppliedSchema(
    ANNOUNCEMENT_ORGANIZATION_OWNERSHIP,
    PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
    async () => {
      const result = await prisma.announcements.deleteMany({
        where: {
          id,
          tenant_id: tenantId,
          ...announcementOrganizationWhere(roleRows),
        },
      });
      if (result.count !== 1) {
        throw new NotFoundException('Announcement not found');
      }
      return result;
    },
  );
}
