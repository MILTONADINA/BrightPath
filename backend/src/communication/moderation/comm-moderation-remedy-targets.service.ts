import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RECIPIENT_LINK_PURPOSES } from '../dto/comm-recipient-link.dto';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import { loadModerationCase } from './comm-moderation-case.helper';
import {
  requireModerationAuthority,
  resolveDecisionCase,
} from './comm-moderation-decision.helper';
import { heldModerationSchools } from './comm-moderation-authority.helper';
import { attachedFileIds } from './comm-moderation-remedy-check.helper';
import { RESTORE_CAPABILITY } from './comm-moderation-restore.helper';
import type { CommModerationRemedyTargetsResponseDto } from './comm-moderation-remedy-targets.dto';
import { toRemedyTargets } from './comm-moderation-remedy-targets.helper';
import {
  MODERATION_ACTOR_CONFLICTED,
  MODERATION_APPEAL_NOT_SUCCESSFUL,
  MODERATION_CASE_UNAVAILABLE,
  hasSuccessfulAppeal,
  isConflictedActor,
} from './comm-moderation-rules.helper';

/** The bound of each source of targets. */
export const REMEDY_TARGET_BOUND = 100;

/**
 * features/feature-09 FR-024.c. The targets a restoration of one case may name,
 * admitted exactly as the restoration is: the restore grant at the case's school
 * with a proven second factor, never a party, only after a successful appeal.
 * Every query carries the tenant predicate. Nothing is written.
 */
@Injectable()
export class CommModerationRemedyTargetsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  async list(
    tenantId: string,
    actorId: string,
    decisionId: string,
    secondFactorVerified = false,
  ): Promise<CommModerationRemedyTargetsResponseDto> {
    const ask = {
      tenantId,
      actorId,
      capability: RESTORE_CAPABILITY,
      secondFactorVerified,
    };
    await heldModerationSchools(this.grants, ask);
    const reportId = await resolveDecisionCase(
      this.prisma,
      tenantId,
      decisionId,
    );
    await requireModerationAuthority(this.prisma, this.grants, ask, reportId);
    const found = await loadModerationCase(
      this.prisma,
      tenantId,
      reportId,
      actorId,
    );
    if (!found) throw new NotFoundException(MODERATION_CASE_UNAVAILABLE);
    if (isConflictedActor(actorId, found.parties)) {
      throw new ForbiddenException(MODERATION_ACTOR_CONFLICTED);
    }
    if (!hasSuccessfulAppeal(found.steps)) {
      throw new ConflictException(MODERATION_APPEAL_NOT_SUCCESSFUL);
    }

    const members = await this.prisma.conversation_participants.findMany({
      where: {
        tenant_id: tenantId,
        conversation_id: found.target.conversationId,
      },
      select: { user_id: true, left_at: true },
      orderBy: { user_id: 'asc' },
      take: REMEDY_TARGET_BOUND + 1,
    });
    const message = await this.prisma.conversation_messages.findFirst({
      where: { id: found.target.messageId, tenant_id: tenantId },
      select: { attachments: true },
    });
    const fileIds = [...attachedFileIds(message?.attachments)].sort();
    const guardians = await this.prisma.guardians.findMany({
      where: {
        tenant_id: tenantId,
        user_id: {
          in: members.slice(0, REMEDY_TARGET_BOUND).map((m) => m.user_id),
        },
      },
      select: { id: true, user_id: true },
      take: REMEDY_TARGET_BOUND + 1,
    });
    const links = await this.prisma.comm_recipient_relationships.findMany({
      where: {
        tenant_id: tenantId,
        person_ref: {
          in: guardians.slice(0, REMEDY_TARGET_BOUND).map((g) => g.id),
        },
        purpose: { in: [...RECIPIENT_LINK_PURPOSES] },
      },
      select: { id: true, person_ref: true, purpose: true },
      orderBy: { id: 'asc' },
      take: REMEDY_TARGET_BOUND + 1,
    });
    return {
      data: toRemedyTargets(
        found.parties.senderId,
        members.slice(0, REMEDY_TARGET_BOUND),
        fileIds.slice(0, REMEDY_TARGET_BOUND),
        guardians.slice(0, REMEDY_TARGET_BOUND),
        links.slice(0, REMEDY_TARGET_BOUND),
      ),
      complete: [members, fileIds, guardians, links].every(
        (source) => source.length <= REMEDY_TARGET_BOUND,
      ),
    };
  }
}
