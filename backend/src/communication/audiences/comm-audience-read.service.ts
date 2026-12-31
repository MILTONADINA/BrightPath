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
    const limit = query.limit ?? 25;
    const page = query.page ?? 1;
    return {
      where: { tenant_id: actor.tenantId, organization_id: organizationId },
      page,
      limit,
      skip: (page - 1) * limit,
    };
  }

  async listDrafts(
    actor: CommLifecycleActor,
    query: CommAudienceListQueryDto,
  ): Promise<CommAudienceDraftPageDto> {
    const { where, page, limit, skip } = await this.scope(actor, query);
    const [items, total] = await Promise.all([
      this.prisma.comm_audience_drafts.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.comm_audience_drafts.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async listPublished(
    actor: CommLifecycleActor,
    query: CommAudienceListQueryDto,
  ): Promise<CommAudiencePageDto> {
    const { where, page, limit, skip } = await this.scope(actor, query);
    const published = { ...where, published_by: { not: null } };
    const [rows, total] = await Promise.all([
      this.prisma.comm_dispatch_audiences.findMany({
        where: published,
        orderBy: { version: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.comm_dispatch_audiences.count({ where: published }),
    ]);
    const superseded = await supersededAudienceIds(this.prisma, where, rows);
    return {
      items: rows.map((row) => audienceView(row, superseded)),
      total,
      page,
      limit,
    };
  }

  async listDraftMembers(
    actor: CommLifecycleActor,
    draftId: string,
    query: CommAudienceListQueryDto,
  ): Promise<CommAudienceMemberPageDto> {
    const { where, page, limit, skip } = await this.scope(actor, query);
    const draft = await this.prisma.comm_audience_drafts.findFirst({
      where: { id: draftId, ...where },
      select: { id: true },
    });
    if (!draft)
      throw new NotFoundException(commError(COMM_AUDIENCE_DRAFT_NOT_FOUND));
    const members = { ...where, draft_id: draft.id };
    const [items, total] = await Promise.all([
      this.prisma.comm_audience_draft_members.findMany({
        where: members,
        select: { recipient_relationship_id: true },
        orderBy: { recipient_relationship_id: 'asc' },
        skip,
        take: limit,
      }),
      this.prisma.comm_audience_draft_members.count({ where: members }),
    ]);
    return { items, total, page, limit };
  }
}
