import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type { CommCapabilityGrantSource } from '../outbox/comm-capability-grants';
import type {
  CommModerationRestrictDto,
  CommModerationRestrictionItemDto,
  CommModerationRestrictionResponseDto,
} from '../dto/comm-moderation.dto';
import { MODERATION_CASE_UNAVAILABLE } from './comm-moderation-rules.helper';
import { beforeWrite } from '../../common/errors/before-write.helper';
import { effectAuthority } from './comm-moderation-effect-authority.helper';
import {
  appendModerationStep,
  type ModerationStepEffect,
} from './comm-moderation-step.helper';
import { heldModerationSchools } from './comm-moderation-authority.helper';
import {
  requireModerationAuthority,
  resolveDecisionCase,
  type ModerationAuthorityClient,
} from './comm-moderation-decision.helper';

export const RESTRICT_CAPABILITY = 'communication.moderation.restrict' as const;
const HOUR_MS = 3_600_000;

type RestrictClient = Pick<PrismaService, '$transaction'> &
  ModerationAuthorityClient;

/**
 * features/feature-09 FR-010 (BP-COMMS-MODERATION-RESTRICT-001,
 * BP-COMMS-MODERATION-RESTRICT-AC-001). A restriction is a separate append-only step
 * on a violation decision, behind its own current capability. The reporter, the author
 * and any triage actor of the case are refused; the grant is asked again inside the
 * transaction just before the effect, so changed authority refuses and writes nothing.
 * Scope, reason, duration, conditions and the notice are recorded with the step, and
 * the appeal stays available: the restricted party may still appeal (APPEAL is allowed
 * from the restricted state). The restricted party is the server-derived author of the
 * reported message, never a request field.
 */
export async function applyModerationRestriction(
  prisma: RestrictClient,
  grants: CommCapabilityGrantSource,
  tenantId: string,
  actorId: string,
  decisionId: string,
  dto: CommModerationRestrictDto,
  secondFactorVerified = false,
  sessionId: string | null = null,
): Promise<CommModerationRestrictionResponseDto> {
  const ask = {
    tenantId,
    actorId,
    capability: RESTRICT_CAPABILITY,
    secondFactorVerified,
  };
  // Admission: the capability must be held before any case read.
  const reportId = await beforeWrite(async () => {
    await heldModerationSchools(grants, ask, prisma);
    const found = await resolveDecisionCase(prisma, tenantId, decisionId);
    await requireModerationAuthority(prisma, grants, ask, found);
    return found;
  });
  const terms = {
    scope: dto.scope,
    duration_hours: dto.duration_hours,
    conditions: dto.conditions,
    notice: dto.notice,
  };
  const hooks: ModerationStepEffect<CommModerationRestrictionResponseDto> = {
    atEffect: () => Promise.resolve(),
    effect: async (tx, step, found) => {
      const startsAt = new Date();
      const row = await tx.comm_moderation_restrictions.create({
        data: {
          tenant_id: tenantId,
          step_id: step.id,
          report_id: reportId,
          decision_step_id: decisionId,
          subject_id: found.parties.senderId,
          conversation_id: found.target.conversationId,
          message_id: found.target.messageId,
          scope: dto.scope,
          conditions: dto.conditions,
          notice: dto.notice,
          starts_at: startsAt,
          expires_at: new Date(
            startsAt.getTime() + dto.duration_hours * HOUR_MS,
          ),
          appeal_available: true,
        },
      });
      return {
        response: { step, restriction: toRestriction(row) },
        audit: {
          scope: row.scope,
          expires_at: row.expires_at.toISOString(),
          decision_step_id: decisionId,
        },
      };
    },
    replay: async (tx, step) => {
      const row = await tx.comm_moderation_restrictions.findFirst({
        where: { tenant_id: tenantId, step_id: step.id },
      });
      if (!row) throw new NotFoundException(MODERATION_CASE_UNAVAILABLE);
      return { step, restriction: toRestriction(row) };
    },
  };
  return appendModerationStep(
    prisma,
    tenantId,
    actorId,
    reportId,
    {
      kind: 'RESTRICTION',
      outcome: dto.scope,
      reasons: dto.reasons,
      intentId: dto.intent_id,
      reviewedVersion: dto.reviewed_version,
      capability: RESTRICT_CAPABILITY,
      authority: effectAuthority(grants, ask, reportId, sessionId),
      detail: { decisionId, ...terms },
    },
    hooks,
  );
}

interface RestrictionRow {
  id: string;
  scope: string;
  conditions: string;
  notice: string;
  starts_at: Date;
  expires_at: Date;
  appeal_available: boolean;
}

function toRestriction(row: RestrictionRow): CommModerationRestrictionItemDto {
  return {
    id: row.id,
    scope: row.scope,
    conditions: row.conditions,
    notice: row.notice,
    starts_at: row.starts_at,
    expires_at: row.expires_at,
    appeal_available: row.appeal_available,
  };
}

/**
 * The restriction in force for a case, for the send and visibility paths: the latest
 * restriction that has not expired and that no later restoration has lifted. Bounded
 * and tenant-predicated. Null when nothing is in force.
 */
export async function findActiveModerationRestriction(
  prisma: Pick<
    PrismaService,
    'comm_moderation_restrictions' | 'comm_moderation_steps'
  >,
  tenantId: string,
  reportId: string,
  now: Date,
): Promise<RestrictionRow | null> {
  const row = await prisma.comm_moderation_restrictions.findFirst({
    where: {
      tenant_id: tenantId,
      report_id: reportId,
      expires_at: { gt: now },
    },
    orderBy: { starts_at: 'desc' },
  });
  if (!row) return null;
  const lifted = await prisma.comm_moderation_steps.findFirst({
    where: { tenant_id: tenantId, report_id: reportId, kind: 'RESTORATION' },
    select: { id: true },
  });
  return lifted ? null : row;
}
