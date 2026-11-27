import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  PlacementResultAppealOpenDto,
  PlacementResultAppealResolveDto,
} from './dto/placement-result.dto';
import {
  assertPlacementCapability,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import {
  assertAssessorIndependent,
  logPlacementDenial,
} from './tvet-placement-conflict.helper';
import { replayOrIntentConflict } from './tvet-placement-intent.helper';
import { evaluateCompletion } from './tvet-placement-outcome-rule.helper';
import {
  assertAppealAdmitted,
  currentResultVersion,
  isUniqueViolation,
  loadResultPlacement,
  ResultArgs,
  resultRowWhere,
  staleResultVersion,
} from './tvet-placement-result-common.helper';
import { PlacementAppealPolicySource } from './tvet-placement-result-policy';

interface Deps {
  prisma: PrismaService;
  audit: AuditService;
  grants: PlacementGrantSource;
  policy: PlacementAppealPolicySource;
}

const appealExists = (appealId: string | null) =>
  new DomainException(
    ErrorCode.PLACEMENT_APPEAL_EXISTS,
    'An appeal against this result version already exists',
    { appeal_id: appealId },
  );

/**
 * feature-92 FR-013: opens an immutable appeal against the latest published
 * result version. Refused unless the actor holds placement.result.appeal.open
 * (deny by default) AND the configured appeal policy admits it; no policy is
 * configured on this branch, so the operation is refused with
 * PLACEMENT.APPEAL.POLICY_UNCONFIGURED. Idempotent by intent_id.
 */
export async function openPlacementResultAppeal(
  deps: Deps,
  args: ResultArgs<PlacementResultAppealOpenDto>,
) {
  const { prisma, audit } = deps;
  const { tenantId, actorId, input } = args;
  const p = await loadResultPlacement(
    prisma,
    tenantId,
    args.placementId,
    args.organizationScope,
  );
  await assertPlacementCapability(
    deps.grants,
    { tenantId, actorId, organizationId: p.organizationId },
    'placement.result.appeal.open',
  );
  const where = resultRowWhere(p);
  // A replay returns the stored appeal even if the policy has since changed.
  const replay = await prisma.placement_result_appeals.findFirst({
    where: { ...where, intent_id: input.intent_id },
  });
  if (replay) {
    return replayOrIntentConflict(
      replay,
      replay.result_version_id === input.result_version_id &&
        replay.grounds === input.grounds &&
        replay.opened_by === actorId,
    );
  }
  const version = await prisma.placement_result_versions.findFirst({
    where: { ...where, id: input.result_version_id },
  });
  if (!version) throw new NotFoundException('Result version not found');
  await assertAppealAdmitted(deps.policy, 'open', {
    tenantId,
    organizationId: p.organizationId,
    placementId: p.id,
    programId: p.programId,
    resultVersionId: version.id,
    publishedAt: version.created_at,
    actorId,
  });

  const current = await currentResultVersion(prisma, p);
  if (current?.id !== version.id) {
    throw staleResultVersion(current?.version_no ?? 0);
  }
  const existing = await prisma.placement_result_appeals.findFirst({
    where: { ...where, result_version_id: version.id },
    select: { id: true },
  });
  if (existing) throw appealExists(existing.id);

  try {
    return await prisma.$transaction(async (tx) => {
      const appeal = await tx.placement_result_appeals.create({
        data: {
          ...where,
          result_version_id: version.id,
          grounds: input.grounds,
          opened_by: actorId,
          intent_id: input.intent_id,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: actorId,
          action: 'CREATE',
          resourceType: 'placement_result_appeal',
          resourceId: appeal.id,
          changes: {
            event: 'placement.result_appealed',
            placement_id: p.id,
            result_version_id: version.id,
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      return appeal;
    });
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    const prior = await prisma.placement_result_appeals.findFirst({
      where: { ...where, intent_id: input.intent_id },
    });
    if (prior) {
      return replayOrIntentConflict(
        prior,
        prior.result_version_id === version.id,
      );
    }
    throw appealExists(null);
  }
}

/**
 * feature-92 FR-013: resolves an open appeal ONLY by appending a superseding
 * result version (upheld: same outcome kind; varied: a different kind with
 * reason). Refused unless the actor holds placement.result.appeal.resolve and
 * the configured appeal policy names a resolving authority (none on this
 * branch). The appellant and conflicted parties cannot resolve. Varying to
 * completed re-checks the approved assessment rule; no date implies it.
 */
export async function resolvePlacementResultAppeal(
  deps: Deps,
  args: ResultArgs<PlacementResultAppealResolveDto> & { appealId: string },
) {
  const { prisma, audit } = deps;
  const { tenantId, actorId, input } = args;
  const p = await loadResultPlacement(
    prisma,
    tenantId,
    args.placementId,
    args.organizationScope,
  );
  await assertPlacementCapability(
    deps.grants,
    { tenantId, actorId, organizationId: p.organizationId },
    'placement.result.appeal.resolve',
  );
  const where = resultRowWhere(p);
  const appeal = await prisma.placement_result_appeals.findFirst({
    where: { ...where, id: args.appealId },
  });
  if (!appeal) throw new NotFoundException('Appeal not found');
  const appealed = await prisma.placement_result_versions.findFirst({
    where: { ...where, id: appeal.result_version_id },
  });
  if (!appealed) throw new NotFoundException('Result version not found');
  await assertAppealAdmitted(deps.policy, 'resolve', {
    tenantId,
    organizationId: p.organizationId,
    placementId: p.id,
    programId: p.programId,
    resultVersionId: appealed.id,
    publishedAt: appealed.created_at,
    actorId,
  });

  const kind =
    input.decision === 'varied' ? input.outcome_kind : appealed.outcome_kind;
  const replay = await prisma.placement_result_versions.findFirst({
    where: { ...where, intent_id: input.intent_id },
  });
  if (replay) {
    return replayOrIntentConflict(
      replay,
      replay.appeal_id === appeal.id &&
        replay.appeal_decision === input.decision &&
        replay.outcome_kind === kind &&
        replay.reason === input.reason &&
        replay.published_by === actorId,
    );
  }
  const resolved = await prisma.placement_result_versions.findFirst({
    where: { ...where, appeal_id: appeal.id },
    select: { id: true },
  });
  if (resolved) {
    throw new DomainException(
      ErrorCode.PLACEMENT_APPEAL_NOT_OPEN,
      'This appeal is already resolved',
      { result_version_id: resolved.id },
    );
  }
  if (actorId === appeal.opened_by) {
    logPlacementDenial(
      'placement.result.appeal.resolve',
      ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
    );
    throw new DomainException(
      ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
      'The appellant cannot resolve their own appeal',
    );
  }
  await assertAssessorIndependent(
    prisma,
    tenantId,
    { id: p.id, studentId: p.studentId },
    actorId,
    'placement.outcome',
  );
  if (
    !kind ||
    (input.decision === 'varied' && kind === appealed.outcome_kind)
  ) {
    throw new BadRequestException(
      'A varied decision needs an outcome kind different from the appealed result',
    );
  }
  const current = await currentResultVersion(prisma, p);
  if (
    current?.id !== appealed.id ||
    current.version_no !== input.base_result_version
  ) {
    throw staleResultVersion(current?.version_no ?? 0);
  }
  let snapshot: Prisma.InputJsonValue = {};
  if (input.decision === 'varied' && kind === 'completed') {
    const rule = await evaluateCompletion(prisma, {
      tenantId,
      placementId: p.id,
      programId: p.programId,
    });
    if (rule.gaps.length > 0) {
      throw new DomainException(
        ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET,
        'The approved assessment rule is not met, so the result cannot be varied to completed',
        { unmet: rule.gaps },
      );
    }
    snapshot = rule.snapshot;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const version = await tx.placement_result_versions.create({
        data: {
          ...where,
          version_no: appealed.version_no + 1,
          outcome_id: appealed.outcome_id,
          outcome_kind: kind,
          basis: 'appeal_resolution',
          appeal_id: appeal.id,
          appeal_decision: input.decision,
          reason: input.reason,
          rule_snapshot: snapshot,
          published_by: actorId,
          intent_id: input.intent_id,
          supersedes: appealed.id,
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
            event: 'placement.result_appeal_resolved',
            placement_id: p.id,
            appeal_id: appeal.id,
            decision: input.decision,
            version_no: version.version_no,
            supersedes: appealed.id,
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      return version;
    });
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    const prior = await prisma.placement_result_versions.findFirst({
      where: { ...where, intent_id: input.intent_id },
    });
    if (prior)
      return replayOrIntentConflict(prior, prior.appeal_id === appeal.id);
    const now = await currentResultVersion(prisma, p);
    throw staleResultVersion(now?.version_no ?? appealed.version_no);
  }
}
