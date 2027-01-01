import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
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
import { readRemedyTargets } from './comm-moderation-remedy-read.helper';
import { RESTORE_CAPABILITY } from './comm-moderation-restore.helper';
import type { CommModerationRemedyTargetsResponseDto } from './comm-moderation-remedy-targets.dto';
import {
  MODERATION_ACTOR_CONFLICTED,
  MODERATION_APPEAL_NOT_SUCCESSFUL,
  MODERATION_CASE_UNAVAILABLE,
  hasSuccessfulAppeal,
  isConflictedActor,
} from './comm-moderation-rules.helper';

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
    await heldModerationSchools(this.grants, ask, this.prisma);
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

    return readRemedyTargets(this.prisma, tenantId, found);
  }
}
