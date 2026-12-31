import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TertiaryDecideAppealDto } from './dto/tertiary-exceptions-appeals.dto';
import {
  auditTertiary,
  replayOrConflict,
  requireTertiaryCapability,
  rethrowTertiaryUnique,
  tertiaryNotFound,
  tertiaryRequestDigest,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { recheckTertiaryCapability } from './tertiary-grant-recheck.helper';

export const APPEAL_SELECT = {
  id: true,
  target_kind: true,
  target_id: true,
  target_decided_by: true,
  learner_id: true,
  filed_by: true,
  status: true,
  base_version: true,
} as const;

export function staleBase(current: number): DomainException {
  return new DomainException(
    ErrorCode.TERTIARY_ATTENDANCE_STALE_BASE,
    'The appealed record changed since it was read',
    { current_version: current },
  );
}

/** Decide an appeal (TertiaryAppealsService.decide): append-only outcome versions. */
export function decideAppeal(
  prisma: PrismaService,
  actor: TertiaryActor,
  id: string,
  dto: TertiaryDecideAppealDto,
  now: Date,
) {
  return withTertiarySchema(async () => {
    await requireTertiaryCapability(
      prisma,
      actor,
      'tertiary.attendance.appeal.review',
      now,
    );
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    };
    const appeal = await prisma.attendance_decision_appeals.findFirst({
      where: { ...scope, id },
      select: APPEAL_SELECT,
    });
    if (!appeal) throw tertiaryNotFound();
    const digest = tertiaryRequestDigest({ id, ...dto });
    const replay = replayOrConflict(
      await prisma.attendance_decision_appeal_outcomes.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
        select: { id: true, request_digest: true },
      }),
      digest,
    );
    if (replay) return viewAppeal(prisma, actor, id);
    if (
      actor.userId === appeal.target_decided_by ||
      actor.userId === appeal.filed_by
    ) {
      throw new DomainException(
        ErrorCode.TERTIARY_ATTENDANCE_SEPARATION_OF_DUTIES,
        'An appeal is reviewed by someone other than the original decider and the filer',
      );
    }
    try {
      await prisma.$transaction(async (tx) => {
        await recheckTertiaryCapability(
          tx,
          actor,
          'tertiary.attendance.appeal.review',
        );
        const head = await tx.attendance_decision_appeal_outcomes.findFirst({
          where: { ...scope, appeal_id: id },
          orderBy: { version_no: 'desc' },
          select: { version_no: true },
        });
        if ((head?.version_no ?? 0) !== dto.base_version)
          throw staleBase(head?.version_no ?? 0);
        const outcome = await tx.attendance_decision_appeal_outcomes.create({
          data: {
            ...scope,
            appeal_id: id,
            version_no: dto.base_version + 1,
            outcome: dto.outcome,
            reasons: dto.reasons,
            reviewer_id: actor.userId,
            target_decided_by: appeal.target_decided_by,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select: { id: true },
        });
        await tx.attendance_decision_appeals.updateMany({
          where: { ...scope, id, status: 'OPEN' },
          data: { status: 'DECIDED' },
        });
        await auditTertiary(
          tx,
          actor,
          'tertiary.appeal.decide',
          'attendance_decision_appeal',
          id,
          {
            outcome: dto.outcome,
            outcome_id: outcome.id,
            version_no: dto.base_version + 1,
          },
        );
      });
    } catch (error) {
      rethrowTertiaryUnique(
        error,
        'A concurrent outcome already used this base version',
      );
    }
    return viewAppeal(prisma, actor, id);
  });
}

/** Read view of one appeal and its outcome head (TertiaryAppealsService). */
export async function viewAppeal(
  prisma: PrismaService,
  actor: TertiaryActor,
  id: string,
) {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const appeal = await prisma.attendance_decision_appeals.findFirst({
    where: { ...scope, id },
    select: APPEAL_SELECT,
  });
  if (!appeal) throw tertiaryNotFound();
  const head = await prisma.attendance_decision_appeal_outcomes.findFirst({
    where: { ...scope, appeal_id: id },
    orderBy: { version_no: 'desc' },
    select: { outcome: true, version_no: true },
  });
  return {
    id: appeal.id,
    target_kind: appeal.target_kind,
    target_id: appeal.target_id,
    learner_id: appeal.learner_id,
    status: appeal.status,
    base_version: appeal.base_version,
    outcome: head?.outcome ?? null,
    outcome_version: head?.version_no ?? 0,
  };
}
