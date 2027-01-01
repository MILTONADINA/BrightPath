import { BadRequestException, ConflictException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type { CommCapabilityGrantSource } from '../outbox/comm-capability-grants';
import type {
  CommModerationRemedyResultDto,
  CommModerationRestorationResponseDto,
  CommModerationRestoreDto,
} from '../dto/comm-moderation.dto';
import {
  MODERATION_APPEAL_NOT_SUCCESSFUL,
  MODERATION_VERSION_NOT_RESTORABLE,
  MODERATION_REMEDY_DUPLICATE,
  hasSuccessfulAppeal,
} from './comm-moderation-rules.helper';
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
import { assertListedTargets } from './comm-moderation-remedy-read.helper';
import { recheckRemedy } from './comm-moderation-remedy-check.helper';

export const RESTORE_CAPABILITY = 'communication.moderation.restore' as const;
/** The step outcome of a restoration; the per-remedy results live in the remedy rows. */
const RESTORATION_OUTCOME = 'remedies_recorded';

type RestoreClient = Pick<PrismaService, '$transaction'> &
  ModerationAuthorityClient;

/**
 * features/feature-09 FR-009 (BP-COMMS-MODERATION-RESTORE-001,
 * BP-COMMS-MODERATION-RESTORE-AC-001). A restoration is a separate append-only step
 * behind its own current capability, allowed only after a successful appeal outcome.
 * Inside one transaction the grant is asked again, then every remedy is rechecked
 * against current participant membership, blocks, recipient relationships and file
 * records and recorded with its result: a remedy whose access is now revoked is
 * recorded as not restored and is never recreated. The report, the decision, any
 * restriction and the appeal steps are never updated (append-only), so the original
 * evidence and decisions survive. The restoration lifts any restriction in force.
 */
export async function applyModerationRestoration(
  prisma: RestoreClient,
  grants: CommCapabilityGrantSource,
  tenantId: string,
  actorId: string,
  decisionId: string,
  dto: CommModerationRestoreDto,
  secondFactorVerified = false,
  sessionId: string | null = null,
): Promise<CommModerationRestorationResponseDto> {
  assertDistinctRemedies(dto);
  const ask = {
    tenantId,
    actorId,
    capability: RESTORE_CAPABILITY,
    secondFactorVerified,
  };
  // Admission: the capability must be held before any case read.
  const reportId = await beforeWrite(async () => {
    await heldModerationSchools(grants, ask, prisma);
    const found = await resolveDecisionCase(prisma, tenantId, decisionId);
    await requireModerationAuthority(prisma, grants, ask, found);
    return found;
  });
  const remedies = dto.remedies.map((r) => ({
    kind: r.kind,
    target_ref: r.target_ref,
    purpose: r.purpose ?? null,
  }));
  const hooks: ModerationStepEffect<CommModerationRestorationResponseDto> = {
    atEffect: async (tx, found) => {
      if (!hasSuccessfulAppeal(found.steps)) {
        throw new ConflictException(MODERATION_APPEAL_NOT_SUCCESSFUL);
      }
      // A RESTORATION step lifts the case's restrictions. Readers then see the
      // restored version in place of the live row (message-restored-version
      // helper); when version remedies are asked for and none of them is the
      // most recent version the outcome names, the step would expose content the
      // outcome never named, so it is refused before any step is written
      // (BP-BLUEPRINT-0296-R02-AC-001).
      const versions = remedies.filter((r) => r.kind === 'message_version');
      if (versions.length > 0) {
        const checkedAt = new Date();
        let restorable = false;
        for (const remedy of versions) {
          const result = await recheckRemedy(
            tx,
            tenantId,
            found,
            remedy,
            checkedAt,
          );
          if (result === 'restored') restorable = true;
        }
        if (!restorable) {
          throw new ConflictException(MODERATION_VERSION_NOT_RESTORABLE);
        }
      }
      await assertListedTargets(tx, tenantId, found, remedies);
    },
    effect: async (tx, step, found) => {
      const checkedAt = new Date();
      const results: CommModerationRemedyResultDto[] = [];
      for (const remedy of remedies) {
        const result = await recheckRemedy(
          tx,
          tenantId,
          found,
          remedy,
          checkedAt,
        );
        results.push({ ...remedy, result, checked_at: checkedAt });
      }
      await tx.comm_moderation_remedies.createMany({
        data: results.map((r, ordinal) => ({
          tenant_id: tenantId,
          ordinal,
          step_id: step.id,
          report_id: reportId,
          remedy_kind: r.kind,
          target_ref: r.target_ref,
          purpose: r.purpose,
          result: r.result,
          checked_at: r.checked_at,
        })),
      });
      return {
        response: { step, remedies: results },
        audit: {
          decision_step_id: decisionId,
          remedies: results.map((r) => ({ kind: r.kind, result: r.result })),
        },
      };
    },
    replay: async (tx, step) => {
      const rows = await tx.comm_moderation_remedies.findMany({
        where: { tenant_id: tenantId, step_id: step.id },
        orderBy: { ordinal: 'asc' },
        take: 20,
      });
      return {
        step,
        remedies: rows.map((r) => ({
          kind: r.remedy_kind,
          target_ref: r.target_ref,
          purpose: r.purpose,
          result: r.result,
          checked_at: r.checked_at,
        })),
      };
    },
  };
  return appendModerationStep(
    prisma,
    tenantId,
    actorId,
    reportId,
    {
      kind: 'RESTORATION',
      outcome: RESTORATION_OUTCOME,
      reasons: dto.reasons,
      intentId: dto.intent_id,
      capability: RESTORE_CAPABILITY,
      authority: effectAuthority(grants, ask, reportId, sessionId),
      detail: { decisionId, remedies },
    },
    hooks,
  );
}

/** One remedy per kind and target; a duplicate is refused before any read. */
function assertDistinctRemedies(dto: CommModerationRestoreDto): void {
  const keys = new Set(dto.remedies.map((r) => `${r.kind}:${r.target_ref}`));
  if (keys.size !== dto.remedies.length) {
    throw new BadRequestException(MODERATION_REMEDY_DUPLICATE);
  }
}
