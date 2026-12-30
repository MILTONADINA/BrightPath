import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsAidApplicationDto,
  FinanceAdjustmentsAidPolicyDto,
  FinanceAdjustmentsAidRecordResponseDto,
} from './dto/finance-adjustments-aid.dto';
import { toMinorUnits } from './finance-adjustments-money.helper';
import {
  commitOnce,
  semanticDigest,
  writeFinanceAdjustmentsAudit,
} from './finance-adjustments-intent.helper';
import {
  assertLearnerInLeaf,
  leafWhere,
  notInScope,
} from './finance-adjustments-scope.helper';

type Db = Prisma.TransactionClient;

/** A policy is current when no later version supersedes it. */
export async function assertPolicyCurrent(
  db: Db,
  p: FinanceAdjustmentsPrincipal,
  policyId: string,
) {
  const policy = await db.aid_policies.findFirst({
    where: { id: policyId, ...leafWhere(p) },
  });
  if (!policy) throw notInScope();
  const successor = await db.aid_policies.findFirst({
    where: { ...leafWhere(p), supersedes_id: policyId },
    select: { id: true },
  });
  if (successor) {
    throw new DomainException(
      ErrorCode.FINANCE_STALE_BASE,
      'The aid policy has been superseded',
    );
  }
  return policy;
}

/**
 * BP-AID-POLICY-001 and BP-AID-APPLICATION-001 (FR-018, FR-015, US-18.7).
 * Applications exist only under a current, complete policy. Submitting an
 * application (including sensitive evidence) never creates, infers or renews
 * an award: there is no eligibility computation here at all.
 */
@Injectable()
export class AidIntakeService {
  constructor(private readonly prisma: PrismaService) {}

  async publishPolicy(
    p: FinanceAdjustmentsPrincipal,
    dto: FinanceAdjustmentsAidPolicyDto,
  ): Promise<FinanceAdjustmentsAidRecordResponseDto> {
    const budget = toMinorUnits(dto.budget, dto.currency);
    const opens = new Date(dto.applications_open_from);
    const closes = new Date(dto.applications_close_at);
    if (closes.getTime() <= opens.getTime()) {
      throw new DomainException(
        ErrorCode.FINANCE_POLICY_REQUIRED,
        'Application window is empty',
      );
    }
    const digest = semanticDigest(p, dto);
    const find = () =>
      this.prisma.aid_policies.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(digest, find, () =>
      this.prisma.$transaction(async (tx) => {
        let version = 1;
        if (dto.supersedes_id) {
          const prior = await assertPolicyCurrent(tx, p, dto.supersedes_id);
          version = prior.version + 1;
        }
        const row = await tx.aid_policies.create({
          data: {
            ...leafWhere(p),
            version,
            name: dto.name,
            supersedes_id: dto.supersedes_id ?? null,
            eligibility_ref: dto.eligibility_ref,
            prohibited_proxies: dto.prohibited_proxies,
            appeal_policy_ref: dto.appeal_policy_ref,
            appeal_window_days: dto.appeal_window_days,
            currency: dto.currency,
            budget_minor: budget,
            applications_open_from: opens,
            applications_close_at: closes,
            published_by: p.actorId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
        });
        await writeFinanceAdjustmentsAudit(
          tx,
          p,
          'aid.policy.published',
          'aid_policy',
          row.id,
          dto.intent_id,
        );
        return row;
      }),
    );
    return { id: fact.id, record: 'policy', state: 'published', replayed };
  }

  async submitApplication(
    p: FinanceAdjustmentsPrincipal,
    dto: FinanceAdjustmentsAidApplicationDto,
    now: Date = new Date(),
  ): Promise<FinanceAdjustmentsAidRecordResponseDto> {
    const digest = semanticDigest(p, dto);
    const find = () =>
      this.prisma.aid_applications.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(digest, find, () =>
      this.prisma.$transaction(async (tx) => {
        const policy = await assertPolicyCurrent(tx, p, dto.policy_id);
        if (
          now < policy.applications_open_from ||
          now > policy.applications_close_at
        ) {
          throw new DomainException(
            ErrorCode.FINANCE_STATE_INVALID,
            'The application window is closed',
          );
        }
        await assertLearnerInLeaf(tx, p, dto.student_id);
        const row = await tx.aid_applications.create({
          data: {
            ...leafWhere(p),
            policy_id: dto.policy_id,
            student_id: dto.student_id,
            submitted_by: p.actorId,
            evidence_refs: dto.evidence_refs,
            conflicted_reviewer_ids: dto.conflicted_reviewer_ids,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
        });
        await writeFinanceAdjustmentsAudit(
          tx,
          p,
          'aid.application.submitted',
          'aid_application',
          row.id,
          dto.intent_id,
        );
        return row;
      }),
    );
    return { id: fact.id, record: 'application', state: 'submitted', replayed };
  }
}
