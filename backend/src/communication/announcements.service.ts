import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  ANNOUNCEMENTS_UNAPPLIED_OMIT,
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import {
  createOrganizationAnnouncement,
  removeOrganizationAnnouncement,
  updateOrganizationAnnouncement,
} from './announcement-organization-scope.helper';
import { announcementViewerWhere } from './announcement-organization-visibility.helper';

@Injectable()
export class AnnouncementsService {
  constructor(private prisma: PrismaService) {}

  async create(
    data: Prisma.announcementsUncheckedCreateInput,
    userId: string,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ) {
    return createOrganizationAnnouncement(
      this.prisma,
      data,
      userId,
      authorizedRoleRows,
    );
  }

  async findAll(
    userId: string,
    page = 1,
    limit = 25,
    targetAudience?: string,
    _includeUnpublished = false,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ) {
    // Projected: profiles.school_id is not an applied column (see create()).
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const tenantId = user?.tenant_id;
    if (!tenantId)
      throw new ForbiddenException('User not found or no tenant assigned');

    return requireAppliedSchema(
      'Announcement organization visibility',
      PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
      async () => {
        // Client audience may narrow server-derived visibility, never widen it.
        const visibility = await announcementViewerWhere(this.prisma, {
          tenantId,
          userId,
          roleRows: authorizedRoleRows,
          requestedAudience: targetAudience,
        });
        const where: Prisma.announcementsWhereInput = {
          tenant_id: tenantId,
          ...visibility,
        };
        const [data, total] = await Promise.all([
          this.prisma.announcements.findMany({
            where,
            skip: (page - 1) * limit,
            take: limit,
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            omit: ANNOUNCEMENTS_UNAPPLIED_OMIT,
            include: {
              users: { select: { first_name: true, last_name: true } },
            },
          }),
          this.prisma.announcements.count({ where }),
        ]);
        return {
          data,
          meta: {
            total,
            page,
            limit,
            hasMore: page * limit < total,
          },
        };
      },
    );
  }

  async findOne(
    id: string,
    tenantId: string,
    _includeUnpublished = false,
    userId?: string,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ) {
    return requireAppliedSchema(
      'Announcement organization visibility',
      PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
      async () => {
        const visibility = await announcementViewerWhere(this.prisma, {
          tenantId,
          userId,
          roleRows: authorizedRoleRows,
        });
        const announcement = await this.prisma.announcements.findFirst({
          where: { id, tenant_id: tenantId, ...visibility },
          omit: ANNOUNCEMENTS_UNAPPLIED_OMIT,
        });
        if (!announcement) {
          throw new NotFoundException('Announcement not found');
        }
        return announcement;
      },
    );
  }

  async update(
    id: string,
    data: {
      title?: string;
      content?: string;
      target_audience?: string;
      is_published?: boolean;
    },
    tenantId: string,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ) {
    return updateOrganizationAnnouncement(
      this.prisma,
      id,
      data,
      tenantId,
      authorizedRoleRows,
    );
  }

  async remove(
    id: string,
    tenantId: string,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ) {
    return removeOrganizationAnnouncement(
      this.prisma,
      id,
      tenantId,
      authorizedRoleRows,
    );
  }
}
