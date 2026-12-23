import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { comm_audience_drafts, Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import {
  OUTBOX_AUDIENCE_LIMIT,
  OUTBOX_AUDIENCE_TOO_LARGE,
} from '../outbox/comm-outbox-rules.helper';
import {
  assertSecondPerson,
  COMM_SCHOOL_APPROVERS,
  requireNamedCommApprover,
  type CommSchoolApprovers,
} from './comm-approver.port';
import { assertAudienceMembers } from './comm-audience-member.helper';
import { requireAudienceInForce } from './comm-audience-version.helper';
import { toAudienceResponse } from './comm-audience-view.helper';
import {
  COMM_INTENT_REUSED,
  refuseRacedWrite,
  requireCommSchool,
  type CommLifecycleActor,
} from './comm-lifecycle.helper';
import { commError } from './comm-lifecycle-errors';
import type {
  CommAudienceResponseDto,
  PublishCommAudienceDto,
} from './dto/comm-audience.dto';

export const COMM_AUDIENCE_DRAFT_NOT_FOUND = 'COMM_AUDIENCE_DRAFT_NOT_FOUND';
export const COMM_AUDIENCE_ALREADY_PUBLISHED =
  'COMM_AUDIENCE_ALREADY_PUBLISHED';

/** features/feature-09 audience lifecycle, step two: a second, named person publishes. */
@Injectable()
export class CommAudiencePublishService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_SCHOOL_APPROVERS)
    private readonly approvers: CommSchoolApprovers,
  ) {}

  async publish(
    actor: CommLifecycleActor,
    draftId: string,
    dto: PublishCommAudienceDto,
  ): Promise<CommAudienceResponseDto> {
    const { tenantId, actorId } = actor;
    await requireCommSchool(this.prisma, tenantId, dto.organization_id);
    const scope = { tenant_id: tenantId, organization_id: dto.organization_id };
    return refuseRacedWrite(
      this.prisma.$transaction(async (tx) => {
        // On the writing transaction: a nomination withdrawn first refuses.
        await requireNamedCommApprover(
          this.approvers,
          dto.organization_id,
          'communication.audience',
          actorId,
          tx,
        );
        const prior = await tx.comm_dispatch_audiences.findFirst({
          where: { tenant_id: tenantId, publish_intent_id: dto.intent_id },
        });
        if (prior) {
          if (
            prior.draft_id !== draftId ||
            prior.published_by !== actorId ||
            prior.publish_reason !== dto.reason ||
            prior.organization_id !== dto.organization_id
          ) {
            throw new ConflictException(commError(COMM_INTENT_REUSED));
          }
          return toAudienceResponse(tx, prior);
        }
        const draft = await tx.comm_audience_drafts.findFirst({
          where: { id: draftId, ...scope },
        });
        if (!draft) {
          throw new NotFoundException(commError(COMM_AUDIENCE_DRAFT_NOT_FOUND));
        }
        assertSecondPerson(actorId, draft.drafted_by);
        return this.write(tx, actorId, draft, dto);
      }),
    );
  }

  private async write(
    tx: Prisma.TransactionClient,
    actorId: string,
    draft: comm_audience_drafts,
    dto: PublishCommAudienceDto,
  ) {
    const scope = {
      tenant_id: draft.tenant_id,
      organization_id: draft.organization_id,
    };
    const published = await tx.comm_dispatch_audiences.findFirst({
      where: { draft_id: draft.id, ...scope },
      select: { id: true },
    });
    if (published) {
      throw new ConflictException(commError(COMM_AUDIENCE_ALREADY_PUBLISHED));
    }
    if (draft.supersedes_audience_id) {
      await requireAudienceInForce(
        tx,
        scope,
        draft.supersedes_audience_id,
        draft.purpose,
      );
    }
    // Counted, not inferred from the capped read below: over the limit that
    // read would be part of the draft, so none of it is published.
    const memberCount = await tx.comm_audience_draft_members.count({
      where: { draft_id: draft.id, ...scope },
    });
    if (memberCount > OUTBOX_AUDIENCE_LIMIT) {
      throw new UnprocessableEntityException({
        code: ErrorCode.COMMUNICATION_AUDIENCE_TOO_LARGE,
        message: OUTBOX_AUDIENCE_TOO_LARGE,
      });
    }
    const members = await tx.comm_audience_draft_members.findMany({
      where: { draft_id: draft.id, ...scope },
      select: { recipient_relationship_id: true },
      take: OUTBOX_AUDIENCE_LIMIT,
    });
    const ids = members.map((m) => m.recipient_relationship_id);
    await assertAudienceMembers(
      tx,
      draft.tenant_id,
      draft.organization_id,
      draft.purpose,
      ids,
      new Date(),
    );
    const audience = await tx.comm_dispatch_audiences.create({
      data: {
        ...scope,
        sender_principal_id: draft.drafted_by,
        conversation_id: draft.conversation_id,
        purpose: draft.purpose,
        locale: draft.locale,
        draft_id: draft.id,
        series_id: draft.series_id,
        version: draft.version,
        published_by: actorId,
        publish_reason: dto.reason,
        publish_intent_id: dto.intent_id,
        supersedes_audience_id: draft.supersedes_audience_id,
      },
    });
    await tx.comm_dispatch_audience_members.createMany({
      data: ids.map((recipient_relationship_id) => ({
        ...scope,
        audience_id: audience.id,
        recipient_relationship_id,
      })),
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: draft.tenant_id,
        user_id: actorId,
        action: 'CREATE',
        resource_type: 'comm_audience',
        resource_id: audience.id,
        changes: {
          event: 'comm.audience.published',
          organization_id: draft.organization_id,
          draft_id: draft.id,
          purpose: draft.purpose,
          version: draft.version,
          member_count: memberCount,
        },
        status: 'success',
      },
    });
    return toAudienceResponse(tx, audience);
  }
}
