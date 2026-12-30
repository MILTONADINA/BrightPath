import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsAidAppealDecisionDto,
  FinanceAdjustmentsAidAppealDto,
  FinanceAdjustmentsAidRecordResponseDto,
} from './dto/finance-adjustments-aid.dto';
import {
  commitOnce,
  semanticDigest,
  writeFinanceAdjustmentsAudit,
} from './finance-adjustments-intent.helper';
import { leafWhere, notInScope } from './finance-adjustments-scope.helper';
import { assertReviewerNotConflicted } from './aid-reviewer-conflict.helper';

const DAY_MS = 86_400_000;

/**
 * BP-AID-APPEAL-001 (FR-014). An appeal is its own record; its outcome is an
 * appended appeal-decision fact and the original aid decision is never
 * rewritten. Standing: only the original applicant may appeal, inside the
 * policy's appeal window. The appeal decider differs from the original
 * decider, the appellant and any conflicted reviewer.
 */
@Injectable()
export class AidAppealsService {
  constructor(private readonly prisma: PrismaService) {}

  async submit(
    p: FinanceAdjustmentsPrincipal,
    dto: FinanceAdjustmentsAidAppealDto,
    now: Date = new Date(),
  ): Promise<FinanceAdjustmentsAidRecordResponseDto> {
    const digest = semanticDigest(p, dto);
    const find = () =>
      this.prisma.aid_appeals.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(
      digest,
      find,
      () =>
        this.prisma.$transaction(async (tx) => {
          const decision = await tx.aid_decisions.findFirst({
            where: { id: dto.decision_id, ...leafWhere(p) },
            include: {
              application: true,
              policy: { select: { appeal_window_days: true } },
            },
          });
          if (!decision) throw notInScope();
          if (decision.application.submitted_by !== p.actorId) {
            throw new DomainException(
              ErrorCode.FINANCE_SAME_ACTOR,
              'Only the applicant may appeal this decision',
            );
          }
          const closes =
            decision.created_at.getTime() +
            decision.policy.appeal_window_days * DAY_MS;
          if (now.getTime() > closes) {
            throw new DomainException(
              ErrorCode.FINANCE_STATE_INVALID,
              'The appeal window has closed',
            );
          }
          const row = await tx.aid_appeals.create({
            data: {
              ...leafWhere(p),
              decision_id: decision.id,
              submitted_by: p.actorId,
              grounds: dto.grounds,
              evidence_refs: dto.evidence_refs,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await writeFinanceAdjustmentsAudit(
            tx,
            p,
            'aid.appeal.submitted',
            'aid_appeal',
            row.id,
            dto.intent_id,
          );
          return row;
        }),
      ErrorCode.FINANCE_STATE_INVALID,
    );
    return { id: fact.id, record: 'appeal', state: 'submitted', replayed };
  }

  async decide(
    p: FinanceAdjustmentsPrincipal,
    id: string,
    dto: FinanceAdjustmentsAidAppealDecisionDto,
  ): Promise<FinanceAdjustmentsAidRecordResponseDto> {
    const digest = semanticDigest(p, dto, id);
    const find = () =>
      this.prisma.aid_appeal_decisions.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(
      digest,
      find,
      () =>
        this.prisma.$transaction(async (tx) => {
          const appeal = await tx.aid_appeals.findFirst({
            where: { id, ...leafWhere(p) },
            include: {
              decision: { include: { application: true } },
              outcome: true,
            },
          });
          if (!appeal) throw notInScope();
          if (appeal.outcome) {
            throw new DomainException(
              ErrorCode.FINANCE_STATE_INVALID,
              'Appeal already decided',
            );
          }
          assertReviewerNotConflicted(p.actorId, appeal.decision.application, [
            appeal.decision.decided_by,
            appeal.submitted_by,
          ]);
          const row = await tx.aid_appeal_decisions.create({
            data: {
              ...leafWhere(p),
              appeal_id: appeal.id,
              outcome: dto.outcome,
              reason: dto.reason,
              decided_by: p.actorId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await writeFinanceAdjustmentsAudit(
            tx,
            p,
            'aid.appeal.decided',
            'aid_appeal',
            appeal.id,
            dto.intent_id,
          );
          return row;
        }),
      ErrorCode.FINANCE_STATE_INVALID,
    );
    return {
      id: fact.appeal_id,
      record: 'appeal',
      state: fact.outcome,
      replayed,
    };
  }
}
