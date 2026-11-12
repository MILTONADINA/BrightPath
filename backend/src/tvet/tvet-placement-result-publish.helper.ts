import { NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementResultPublishDto } from './dto/placement-result.dto';
import {
  assertPlacementCapability,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { assertAssessorIndependent } from './tvet-placement-conflict.helper';
import { replayOrIntentConflict } from './tvet-placement-intent.helper';
import {
  currentResultVersion,
  isUniqueViolation,
  latestOutcome,
  loadResultPlacement,
  pendingAppealOn,
  ResultArgs,
  resultRowWhere,
  staleResultVersion,
} from './tvet-placement-result-common.helper';

/**
 * feature-92 FR-013: publishes the latest FR-012 outcome as an immutable,
 * appealable result version. Capability-gated (deny by default) and
 * conflict-checked. The new version supersedes the prior one (never updates
 * it), is bound to the base result version (compare-and-set through the unique
 * version number) and commits with its audit row. A replayed intent returns
 * the stored version; the same intent with another body is the intent
 * conflict; a second publication of the same outcome is refused. Nothing here
 * writes the placement, its status or industry_attachments.final_score.
 */
export async function publishPlacementResult(
  prisma: PrismaService,
  audit: AuditService,
  grants: PlacementGrantSource,
  args: ResultArgs<PlacementResultPublishDto>,
) {
  const { tenantId, actorId, input } = args;
  const placement = await loadResultPlacement(
    prisma,
    tenantId,
    args.placementId,
    args.organizationScope,
  );
  await assertPlacementCapability(
    grants,
    { tenantId, actorId, organizationId: placement.organizationId },
    'placement.result.publish',
  );
  const where = resultRowWhere(placement);

  const replay = await prisma.placement_result_versions.findFirst({
    where: { ...where, intent_id: input.intent_id },
  });
  if (replay) {
    return replayOrIntentConflict(
      replay,
      replay.basis === 'publication' &&
        replay.outcome_id === input.outcome_id &&
        replay.version_no === input.base_result_version + 1 &&
        replay.reason === input.reason &&
        replay.published_by === actorId,
    );
  }
  await assertAssessorIndependent(
    prisma,
    tenantId,
    { id: placement.id, studentId: placement.studentId },
    actorId,
    'placement.outcome',
  );

  const outcome = await prisma.placement_outcomes.findFirst({
    where: { ...where, id: input.outcome_id },
    select: { id: true, outcome_kind: true },
  });
  if (!outcome) throw new NotFoundException('Outcome not found');
  const latest = await latestOutcome(prisma, placement);
  if (latest?.id !== outcome.id) {
    throw new DomainException(
      ErrorCode.PLACEMENT_RESULT_OUTCOME_SUPERSEDED,
      'A later outcome was recorded for this placement; publish that one',
      { latest_outcome_id: latest?.id ?? null },
    );
  }
  const published = await prisma.placement_result_versions.findFirst({
    where: { ...where, outcome_id: outcome.id, basis: 'publication' },
    select: { id: true },
  });
  if (published) {
    throw new DomainException(
      ErrorCode.PLACEMENT_RESULT_ALREADY_PUBLISHED,
      'This outcome is already published',
      { result_version_id: published.id },
    );
  }
  const current = await currentResultVersion(prisma, placement);
  const currentNo = current?.version_no ?? 0;
  if (currentNo !== input.base_result_version) {
    throw staleResultVersion(currentNo);
  }
  if (current && (await pendingAppealOn(prisma, placement, current.id))) {
    throw new DomainException(
      ErrorCode.PLACEMENT_RESULT_APPEAL_PENDING,
      'An appeal against the current result is pending; it is resolved only by the appeal authority',
    );
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const version = await tx.placement_result_versions.create({
        data: {
          ...where,
          version_no: currentNo + 1,
          outcome_id: outcome.id,
          outcome_kind: outcome.outcome_kind,
          basis: 'publication',
          reason: input.reason,
          published_by: actorId,
          intent_id: input.intent_id,
          supersedes: current?.id ?? null,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: actorId,
          action: 'CREATE',
          resourceType: 'placement_result_version',
          resourceId: version.id,
          changes: {
            event: 'placement.outcome_published',
            placement_id: placement.id,
            outcome_id: outcome.id,
            version_no: version.version_no,
            supersedes: version.supersedes,
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      return version;
    });
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    // A concurrent retry of this intent may have committed first.
    const prior = await prisma.placement_result_versions.findFirst({
      where: { ...where, intent_id: input.intent_id },
    });
    if (prior) {
      return replayOrIntentConflict(prior, prior.outcome_id === outcome.id);
    }
    const now = await currentResultVersion(prisma, placement);
    throw staleResultVersion(now?.version_no ?? currentNo);
  }
}
