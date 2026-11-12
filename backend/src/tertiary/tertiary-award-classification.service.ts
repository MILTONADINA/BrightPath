import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryClassifyAwardDto } from './dto/tertiary-progression.dto';
import {
  auditTertiary,
  auditTertiaryRefusal,
  createIdempotent,
} from './tertiary-db.helper';
import {
  isAwardPolicyBody,
  policyUnusable,
} from './tertiary-policy-narrow.helper';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import {
  classifyAward,
  type AwardPolicyBody,
} from './tertiary-progression-rules.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const CLASSIFICATION_SELECT = {
  id: true,
  learner_ref: true,
  award_ref: true,
  scale_version: true,
  rounding_version: true,
  repeat_treatment: true,
  final_score: true,
  class_code: true,
  provenance: true,
} as const;

/**
 * Award classification (FR-011, US-84.9): computed only under the exact current
 * award policy. Results on any other scale or rounding version (an example band
 * set, a stale or missing version) are rejected as mixed; the repeat treatment
 * and rounding come from the policy and every attempt stays as provenance.
 */
@Injectable()
export class TertiaryAwardClassificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async classify(actor: TertiaryActor, dto: TertiaryClassifyAwardDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_award_classifications.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: CLASSIFICATION_SELECT,
        }),
      expected: { learner_ref: dto.learner_ref, award_ref: dto.award_ref },
      create: () => this.computeAndStore(ctx, dto),
    });
    return {
      id: row.id,
      learner_ref: row.learner_ref,
      award_ref: row.award_ref,
      scale_version: row.scale_version,
      rounding_version: row.rounding_version,
      repeat_treatment: row.repeat_treatment,
      final_score: String(row.final_score),
      class_code: row.class_code,
      provenance: row.provenance,
      replayed,
    };
  }

  private async computeAndStore(
    ctx: TertiaryCtx,
    dto: TertiaryClassifyAwardDto,
  ) {
    const policies = await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'award.classify',
      { award: dto.policy_version_id },
    );
    const policy = policies.award.body;
    if (!isAwardPolicyBody(policy)) throw policyUnusable('award');
    const verdict = classifyAward(dto.results, policy);
    if (!verdict.ok) {
      await auditTertiaryRefusal(
        this.audit,
        ctx,
        'tertiary_award_classification',
        verdict.code,
      );
      throw new DomainException(
        verdict.code === 'version_mixed'
          ? ErrorCode.TERTIARY_VERSION_MIXED
          : ErrorCode.TERTIARY_EVIDENCE_INVALID,
        verdict.code === 'version_mixed'
          ? 'Results are not all on the effective award scale and rounding version'
          : 'No results were supplied',
        { policy: 'award' },
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.tertiary_award_classifications.create({
        data: {
          ...scopeWhere(ctx),
          learner_ref: dto.learner_ref,
          award_ref: dto.award_ref,
          policy_version_id: policies.award.id,
          scale_version: policy.scale_version,
          rounding_version: policy.rounding_version,
          repeat_treatment: policy.repeat_treatment,
          final_score: verdict.final_score,
          class_code: verdict.class_code,
          provenance: verdict.provenance,
          computed_by: ctx.actorId,
          intent_id: dto.intent_id,
        },
        select: CLASSIFICATION_SELECT,
      });
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_award_classification',
        created.id,
        {
          class_code: verdict.class_code,
        },
      );
      return created;
    });
  }
}
