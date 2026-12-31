import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import {
  COMM_SCHOOL_APPROVERS,
  isNamedCommApprover,
  type CommSchoolApprovers,
} from './comm-approver.port';
import { COMM_AUDIENCE_DRAFT_NOT_FOUND } from './comm-audience-publish.service';
import {
  audienceView,
  supersededAudienceIds,
} from './comm-audience-view.helper';
import {
  requireCommAuthor,
  requireCommSchool,
  type CommLifecycleActor,
} from './comm-lifecycle.helper';
import { commError } from './comm-lifecycle-errors';
import { afterCursor, commPage } from './comm-keyset.helper';
import type {
  CommAudienceDraftPageDto,
  CommAudienceListQueryDto,
  CommAudienceMemberPageDto,
  CommAudiencePageDto,
} from './dto/comm-audience.dto';

/** Reads for the two people in the lifecycle: the author and the named approver. */
@Injectable()
export class CommAudienceReadService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
    @Inject(COMM_SCHOOL_APPROVERS)
    private readonly approvers: CommSchoolApprovers,
  ) {}

  private async scope(
    actor: CommLifecycleActor,
    query: CommAudienceListQueryDto,
  ) {
    const organizationId = query.organization_id;
    await requireCommSchool(this.prisma, actor.tenantId, organizationId);
    const approver = await isNamedCommApprover(
      this.approvers,
      organizationId,
      'communication.audience',
      actor.actorId,
    );
    if (!approver) {
      await requireCommAuthor(this.grants, actor, organizationId);
    }
    return {
      where: { tenant_id: actor.tenantId, organization_id: organizationId },
      limit: query.limit ?? 25,
      cursor: query.cursor,
    };
  }

  async listDrafts(
    actor: CommLifecycleActor,
    query: CommAudienceListQueryDto,
  ): Promise<CommAudienceDraftPageDto> {
    const { where, limit, cursor } = await this.scope(actor, query);
    const [items, total] = await Promise.all([
      this.prisma.comm_audience_drafts.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        ...afterCursor(cursor),
        take: limit + 1,
      }),
      this.prisma.comm_audience_drafts.count({ where }),
    ]);
    return commPage(items, total, limit, (row) => row.id);
  }

  async listPublished(
    actor: CommLifecycleActor,
    query: CommAudienceListQueryDto,
  ): Promise<CommAudiencePageDto> {
    const { where, limit, cursor } = await this.scope(actor, query);
    const published = { ...where, published_by: { not: null } };
    const [rows, total] = await Promise.all([
      this.prisma.comm_dispatch_audiences.findMany({
        where: published,
        orderBy: [{ version: 'desc' }, { id: 'desc' }],
        ...afterCursor(cursor),
        take: limit + 1,
      }),
      this.prisma.comm_dispatch_audiences.count({ where: published }),
    ]);
    const superseded = await supersededAudienceIds(this.prisma, where, rows);
    const page = commPage(rows, total, limit, (row) => row.id);
    return {
      ...page,
      items: page.items.map((row) => audienceView(row, superseded)),
    };
  }

  async listDraftMembers(
    actor: CommLifecycleActor,
    draftId: string,
    query: CommAudienceListQueryDto,
  ): Promise<CommAudienceMemberPageDto> {
    const { where, limit, cursor } = await this.scope(actor, query);
    const draft = await this.prisma.comm_audience_drafts.findFirst({
      where: { id: draftId, ...where },
      select: { id: true },
    });
    if (!draft)
      throw new NotFoundException(commError(COMM_AUDIENCE_DRAFT_NOT_FOUND));
    const members = { ...where, draft_id: draft.id };
    const [items, total] = await Promise.all([
      this.prisma.comm_audience_draft_members.findMany({
        // The member id is unique in one draft, so it is the whole key.
        where: {
          ...members,
          ...(cursor ? { recipient_relationship_id: { gt: cursor } } : {}),
        },
        select: { recipient_relationship_id: true },
        orderBy: { recipient_relationship_id: 'asc' },
        take: limit + 1,
      }),
      this.prisma.comm_audience_draft_members.count({ where: members }),
    ]);
    return commPage(
      items,
      total,
      limit,
      (row) => row.recipient_relationship_id,
    );
  }
}
