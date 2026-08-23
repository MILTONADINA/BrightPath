import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  buildAudienceWhere,
  nonStaffFallbackAudienceWhere,
} from './announcement-audience.guard';
import {
  announcementDepartmentScope,
  mergeAnnouncementDepartmentScope,
} from './announcement-department-scope.helper';
import { ANNOUNCEMENTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';

@Injectable()
export class AnnouncementsService {
  constructor(private prisma: PrismaService) {}

  async create(data: Prisma.announcementsUncheckedCreateInput, userId: string) {
    // INV-CONTRACT-008: unprojected reads SELECT `profiles.school_id` and
    // RETURNING `announcements.department_id` — neither is an applied column
    // (dropped by 20260528000001 / added only by the unapplied 20260817021000),
    // so every announcement read and write 42703'd → P2022 → 500. Project.
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User not found or no tenant assigned');

    return this.prisma.announcements.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
        author_id: userId,
      },
      omit: ANNOUNCEMENTS_UNAPPLIED_OMIT,
    });
  }

  async findAll(
    userId: string,
    page = 1,
    limit = 25,
    targetAudience?: string,
    includeUnpublished = false,
  ) {
    // Projected: profiles.school_id is not an applied column (see create()).
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User not found or no tenant assigned');

    // Audience is derived from the CALLER'S roles + enrolment server-side; the
    // client-supplied targetAudience may only narrow it, never widen it.
    const audience = await buildAudienceWhere(this.prisma, {
      userId,
      tenantId: user.tenant_id,
      isStaff: includeUnpublished,
      requestedAudience: targetAudience,
    });
    const departmentScope = await announcementDepartmentScope(
      this.prisma,
      user.tenant_id,
      userId,
    );
    const viewerScope = mergeAnnouncementDepartmentScope(
      audience,
      departmentScope,
    );

    const where: Prisma.announcementsWhereInput = {
      tenant_id: user.tenant_id,
      ...viewerScope,
      // Non-staff callers only see announcements that are published AND whose
      // scheduled publish_at has already elapsed — never drafts or future posts.
      ...(includeUnpublished
        ? {}
        : { is_published: true, publish_at: { lte: new Date() } }),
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
  }

  async findOne(
    id: string,
    tenantId: string,
    includeUnpublished = false,
    userId?: string,
  ) {
    const now = new Date();
    // A non-staff caller may not fetch a draft / not-yet-published post by id,
    // NOR a staff-only, expired, or wrong-class one. When the caller's user id
    // is available we build the EXACT same per-role + per-enrolment predicate
    // findAll uses, so a direct id fetch cannot bypass the list gate (a parent
    // could otherwise read a 'students'-targeted post, and anyone could read a
    // post targeted at a class they are not in). The coarse allowlist is only
    // the fallback for internal callers that have no user id (update/remove,
    // which pass includeUnpublished=true anyway).
    const audience = !includeUnpublished
      ? userId
        ? await buildAudienceWhere(this.prisma, {
            userId,
            tenantId,
            isStaff: false,
            now,
          })
        : nonStaffFallbackAudienceWhere(now)
      : {};
    const departmentScope = await announcementDepartmentScope(
      this.prisma,
      tenantId,
      userId,
    );
    const viewerScope = mergeAnnouncementDepartmentScope(
      audience,
      departmentScope,
    );
    const announcement = await this.prisma.announcements.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...(includeUnpublished
          ? {}
          : { is_published: true, publish_at: { lte: now } }),
        ...viewerScope,
      },
      omit: ANNOUNCEMENTS_UNAPPLIED_OMIT,
    });
    if (!announcement) throw new NotFoundException('Announcement not found');
    return announcement;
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
  ) {
    // Staff (ADMIN/PRINCIPAL only — enforced at the controller) must be able to
    // edit drafts and future-scheduled posts, so bypass the published-only gate.
    await this.findOne(id, tenantId, true);
    // Explicit allowlist — never spread caller data straight into Prisma so a
    // phantom field (e.g. is_active / is_pinned) can never 500 the update.
    const update: Prisma.announcementsUpdateInput = {};
    if (data.title !== undefined) update.title = data.title;
    if (data.content !== undefined) update.content = data.content;
    if (data.target_audience !== undefined)
      update.target_audience = data.target_audience;
    if (data.is_published !== undefined)
      update.is_published = data.is_published;
    return this.prisma.announcements.update({
      where: { id },
      data: update,
      omit: ANNOUNCEMENTS_UNAPPLIED_OMIT,
    });
  }

  async remove(id: string, tenantId: string) {
    // Staff-only path (controller @Roles ADMIN/PRINCIPAL) — allow deleting
    // drafts and future-scheduled posts, not just live ones.
    await this.findOne(id, tenantId, true);
    return this.prisma.announcements.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
