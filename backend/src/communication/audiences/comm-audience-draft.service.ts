import {
  ConflictException,
  Inject,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { idempotencyFingerprint } from '../../common/idempotency-fingerprint.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import {
  assertAudienceMembers,
  assertRecipientLinkSight,
} from './comm-audience-member.helper';
import { nextAudienceVersion } from './comm-audience-version.helper';
import {
  COMM_INTENT_REUSED,
  refuseRacedWrite,
  requireCommAuthor,
  requireCommSchool,
  type CommLifecycleActor,
} from './comm-lifecycle.helper';
import { commError } from './comm-lifecycle-errors';
import type {
  CommAudienceDraftResponseDto,
  DraftCommAudienceDto,
} from './dto/comm-audience.dto';

export const COMM_AUDIENCE_CONVERSATION_NOT_AVAILABLE =
  'COMM_AUDIENCE_CONVERSATION_NOT_AVAILABLE';
export const COMM_AUDIENCE_LOCALE_NOT_ACTIVATED =
  'COMM_AUDIENCE_LOCALE_NOT_ACTIVATED';

/** features/feature-09 audience lifecycle, step one: the draft nobody can send to. */
@Injectable()
export class CommAudienceDraftService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  async draft(
    actor: CommLifecycleActor,
    dto: DraftCommAudienceDto,
  ): Promise<CommAudienceDraftResponseDto> {
    const { tenantId, actorId } = actor;
    await requireCommSchool(this.prisma, tenantId, dto.organization_id);
    await requireCommAuthor(this.grants, actor, dto.organization_id);
    await assertRecipientLinkSight(
      this.prisma,
      tenantId,
      actorId,
      dto.organization_id,
    );
    const digest = idempotencyFingerprint('comm.audience.draft', { ...dto });
    return refuseRacedWrite(
      this.prisma.$transaction(async (tx) => {
        const prior = await tx.comm_audience_drafts.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (prior) {
          if (prior.request_digest !== digest || prior.drafted_by !== actorId) {
            throw new ConflictException(commError(COMM_INTENT_REUSED));
          }
          return prior;
        }
        return this.create(tx, actor, dto, digest);
      }),
    );
  }

  private async create(
    tx: Prisma.TransactionClient,
    { tenantId, actorId }: CommLifecycleActor,
    dto: DraftCommAudienceDto,
    digest: string,
  ) {
    const participant = await tx.conversation_participants.findFirst({
      where: {
        tenant_id: tenantId,
        conversation_id: dto.conversation_id,
        user_id: actorId,
        left_at: null,
      },
      select: { id: true },
    });
    if (!participant) {
      throw new UnprocessableEntityException(
        commError(COMM_AUDIENCE_CONVERSATION_NOT_AVAILABLE),
      );
    }
    const language = await tx.communication_language_activations.findFirst({
      where: { tenant_id: tenantId, language_code: dto.locale },
      select: { id: true },
    });
    if (!language) {
      throw new UnprocessableEntityException(
        commError(COMM_AUDIENCE_LOCALE_NOT_ACTIVATED),
      );
    }
    const scope = { tenant_id: tenantId, organization_id: dto.organization_id };
    await assertAudienceMembers(
      tx,
      tenantId,
      dto.organization_id,
      dto.purpose,
      dto.member_relationship_ids,
      new Date(),
    );
    const series = await nextAudienceVersion(tx, scope, dto);
    const draft = await tx.comm_audience_drafts.create({
      data: {
        ...scope,
        ...series,
        drafted_by: actorId,
        conversation_id: dto.conversation_id,
        purpose: dto.purpose,
        locale: dto.locale,
        supersedes_audience_id: dto.supersedes_audience_id ?? null,
        reason: dto.reason,
        intent_id: dto.intent_id,
        request_digest: digest,
      },
    });
    await tx.comm_audience_draft_members.createMany({
      data: dto.member_relationship_ids.map((recipient_relationship_id) => ({
        ...scope,
        draft_id: draft.id,
        recipient_relationship_id,
      })),
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorId,
        action: 'CREATE',
        resource_type: 'comm_audience_draft',
        resource_id: draft.id,
        changes: {
          event: 'comm.audience.drafted',
          organization_id: dto.organization_id,
          purpose: dto.purpose,
          version: series.version,
          member_count: dto.member_relationship_ids.length,
        },
        status: 'success',
      },
    });
    return draft;
  }
}
