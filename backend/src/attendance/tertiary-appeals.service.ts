import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryDecideAppealDto,
  TertiaryFileAppealDto,
} from './dto/tertiary-exceptions-appeals.dto';
import {
  auditTertiary,
  replayOrConflict,
  requireTertiaryCapability,
  tertiaryRequestDigest,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { recheckTertiaryCapability } from './tertiary-grant-recheck.helper';
import { resolveAppealTarget } from './tertiary-appeal-target.helper';
import {
  APPEAL_SELECT,
  decideAppeal,
  staleBase,
  viewAppeal,
} from './tertiary-appeals-decide.helper';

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
      await requireTertiaryCapability(
        this.prisma,
        actor,
        'tertiary.attendance.appeal.file',
        now,
      );
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
      };
      const digest = tertiaryRequestDigest(dto);
      const replay = replayOrConflict(
        await this.prisma.attendance_decision_appeals.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
          select: { ...APPEAL_SELECT, request_digest: true },
        }),
        digest,
      );
      if (replay) return this.view(actor, replay.id);
      const target = await resolveAppealTarget(
        this.prisma,
        actor,
        dto.target_kind,
        dto.target_id,
      );
      if (target.version !== dto.base_version) throw staleBase(target.version);
      const created = await this.prisma.$transaction(async (tx) => {
        await recheckTertiaryCapability(
          tx,
          actor,
          'tertiary.attendance.appeal.file',
        );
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
        await auditTertiary(
          tx,
          actor,
          'tertiary.appeal.file',
          'attendance_decision_appeal',
          row.id,
          {
            target_kind: dto.target_kind,
            target_id: dto.target_id,
          },
        );
        return row;
      });
      return this.view(actor, created.id);
    });
  }

  decide(
    actor: TertiaryActor,
    id: string,
    dto: TertiaryDecideAppealDto,
    now = new Date(),
  ) {
    return decideAppeal(this.prisma, actor, id, dto, now);
  }

  private view(actor: TertiaryActor, id: string) {
    return viewAppeal(this.prisma, actor, id);
  }
}
