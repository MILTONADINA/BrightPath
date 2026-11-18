import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TertiaryDecideAppealDto,
  TertiaryFileAppealDto,
} from './dto/tertiary-exceptions-appeals.dto';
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
import { resolveAppealTarget } from './tertiary-appeal-target.helper';

const APPEAL_SELECT = {
  id: true,
  target_kind: true,
  target_id: true,
  target_decided_by: true,
  learner_id: true,
  filed_by: true,
  status: true,
  base_version: true,
} as const;

function staleBase(current: number): DomainException {
  return new DomainException(
    ErrorCode.TERTIARY_ATTENDANCE_STALE_BASE,
    'The appealed record changed since it was read',
    { current_version: current },
  );
}

/**
 * File and decide appeals against an eligibility decision, an excuse decision,
 * an exception decision or a notice. An open appeal keeps the dependent exam
 * eligibility APPEALED (never silently INELIGIBLE). The reviewer holds the
 * appeal capability and is neither the original decider nor the filer (also a
 * database CHECK); outcomes are append-only versions. Appeal windows and the
 * outcome vocabulary beyond UPHELD/NOT_UPHELD are open institution decisions.
 */
@Injectable()
export class TertiaryAppealsService {
  constructor(private readonly prisma: PrismaService) {}

  file(actor: TertiaryActor, dto: TertiaryFileAppealDto, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(this.prisma, actor, 'tertiary.attendance.appeal.file', now);
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const digest = tertiaryRequestDigest(dto);
      const replay = replayOrConflict(
        await this.prisma.attendance_decision_appeals.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
          select: { ...APPEAL_SELECT, request_digest: true },
        }),
        digest,
      );
      if (replay) return this.view(actor, replay.id);
      const target = await resolveAppealTarget(this.prisma, actor, dto.target_kind, dto.target_id);
      if (target.version !== dto.base_version) throw staleBase(target.version);
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.attendance_decision_appeals.create({
          data: {
            ...scope,
            target_kind: dto.target_kind,
            target_id: dto.target_id,
            target_decided_by: target.decidedBy,
            learner_id: target.learnerId,
            filed_by: actor.userId,
            reasons: dto.reasons,
            base_version: dto.base_version,
            status: 'OPEN',
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select: { id: true },
        });
        await auditTertiary(tx, actor, 'tertiary.appeal.file', 'attendance_decision_appeal', row.id, {
          target_kind: dto.target_kind,
          target_id: dto.target_id,
        });
        return row;
      });
      return this.view(actor, created.id);
    });
  }

  decide(actor: TertiaryActor, id: string, dto: TertiaryDecideAppealDto, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(this.prisma, actor, 'tertiary.attendance.appeal.review', now);
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const appeal = await this.prisma.attendance_decision_appeals.findFirst({
        where: { ...scope, id },
        select: APPEAL_SELECT,
      });
      if (!appeal) throw tertiaryNotFound();
      const digest = tertiaryRequestDigest({ id, ...dto });
      const replay = replayOrConflict(
        await this.prisma.attendance_decision_appeal_outcomes.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
          select: { id: true, request_digest: true },
        }),
        digest,
      );
      if (replay) return this.view(actor, id);
      if (actor.userId === appeal.target_decided_by || actor.userId === appeal.filed_by) {
        throw new DomainException(
          ErrorCode.TERTIARY_ATTENDANCE_SEPARATION_OF_DUTIES,
          'An appeal is reviewed by someone other than the original decider and the filer',
        );
      }
      try {
        await this.prisma.$transaction(async (tx) => {
          const head = await tx.attendance_decision_appeal_outcomes.findFirst({
            where: { ...scope, appeal_id: id },
            orderBy: { version_no: 'desc' },
            select: { version_no: true },
          });
          if ((head?.version_no ?? 0) !== dto.base_version) throw staleBase(head?.version_no ?? 0);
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
          await auditTertiary(tx, actor, 'tertiary.appeal.decide', 'attendance_decision_appeal', id, {
            outcome: dto.outcome,
            outcome_id: outcome.id,
            version_no: dto.base_version + 1,
          });
        });
      } catch (error) {
        rethrowTertiaryUnique(error, 'A concurrent outcome already used this base version');
      }
      return this.view(actor, id);
    });
  }

  private async view(actor: TertiaryActor, id: string) {
    const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
    const appeal = await this.prisma.attendance_decision_appeals.findFirst({
      where: { ...scope, id },
      select: APPEAL_SELECT,
    });
    if (!appeal) throw tertiaryNotFound();
    const head = await this.prisma.attendance_decision_appeal_outcomes.findFirst({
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
}
