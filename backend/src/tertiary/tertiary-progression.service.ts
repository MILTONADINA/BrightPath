import { closeMembership } from './programme-membership.helper';
import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryProgressionDecisionDto } from './dto/tertiary-progression.dto';
import { addDays } from './tertiary-case.helper';
import {
  assertNotSelf,
  auditTertiary,
  auditTertiaryRefusal,
  createIdempotent,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import { progressionView } from './tertiary-progression-view.helper';
import {
  isStandingPolicyBody,
  policyUnusable,
} from './tertiary-policy-narrow.helper';
import { toJsonObject } from './tertiary-json.helper';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import {
  addCalendarDays,
  dateOnly,
  schoolLocalDate,
  standingDecisionAllowed,
} from './tertiary-progression-rules.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const SELECT = {
  id: true,
  learner_ref: true,
  kind: true,
  outcome_code: true,
  version_no: true,
  notice_ref: true,
  appeal_until: true,
  support_start: true,
  support_end: true,
  supersedes_id: true,
  reason: true,
} as const;

/**
 * Standing, probation and discontinuation (FR-008, US-84.7): reasoned,
 * appealable decisions under an approved rule version. Nothing is derived from
 * a GPA: with no approved rule nothing is created, and the refusal names the
 * policy. Discontinuation is reachable only through its own route and grant
 * (`allowedKinds`) and is always an explicit human decision, never a side effect.
 */
@Injectable()
export class TertiaryProgressionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async decide(
    actor: TertiaryActor,
    dto: TertiaryProgressionDecisionDto,
    allowedKinds: readonly string[],
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    if (!allowedKinds.includes(dto.kind)) {
      await auditTertiaryRefusal(
        this.audit,
        ctx,
        'tertiary_progression_decision',
        'kind_not_authorised',
      );
      throw new DomainException(
        ErrorCode.TERTIARY_NOT_AUTHORISED,
        'This route is not authorised to record that kind of decision',
      );
    }
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_progression_decisions.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: SELECT,
        }),
      expected: {
        learner_ref: dto.learner_ref,
        kind: dto.kind,
        outcome_code: dto.outcome_code,
        reason: dto.reason,
      },
      create: () => this.append(ctx, dto),
    });
    return progressionView(row, replayed);
  }

  private async append(ctx: TertiaryCtx, dto: TertiaryProgressionDecisionDto) {
    await assertNotSelf(
      this.audit,
      ctx,
      dto.learner_user_id,
      'tertiary_progression_decision',
    );
    const policies = await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'progression.standing',
      { standing: dto.rule_version_id },
    );
    const rule = policies.standing.body;
    if (!isStandingPolicyBody(rule)) throw policyUnusable('standing');
    const verdict = standingDecisionAllowed(rule, dto.evidence, dto);
    if (!verdict.ok) {
      await auditTertiaryRefusal(
        this.audit,
        ctx,
        'tertiary_progression_decision',
        verdict.code,
      );
      throw new DomainException(
        ErrorCode.TERTIARY_RULE_REFUSED,
        `The decision does not satisfy the approved standing rule (${verdict.code})`,
        { reason: verdict.code },
      );
    }
    const now = tertiaryClock.now();
    const today = schoolLocalDate(
      now,
      await resolveTenantTimezone(this.prisma, ctx.tenantId),
    );
    return this.prisma.$transaction(async (tx) => {
      const latest = await tx.tertiary_progression_decisions.findFirst({
        where: {
          learner_ref: dto.learner_ref,
          kind: dto.kind,
          ...scopeWhere(ctx),
        },
        orderBy: { version_no: 'desc' },
        select: { id: true, version_no: true },
      });
      if ((latest?.id ?? null) !== (dto.supersedes_id ?? null)) {
        if (dto.supersedes_id && !latest) throw tertiaryNotFound('Decision');
        throw stateConflict('A correction must name the latest decision');
      }
      const created = await tx.tertiary_progression_decisions.create({
        data: {
          ...scopeWhere(ctx),
          learner_ref: dto.learner_ref,
          kind: dto.kind,
          outcome_code: dto.outcome_code,
          rule_version_id: policies.standing.id,
          calculation_version: rule.calculation_version,
          evidence: toJsonObject(dto.evidence),
          reason: dto.reason,
          decided_by: ctx.actorId,
          support_start: dto.kind === 'PROBATION' ? dateOnly(today) : null,
          support_end:
            dto.kind === 'PROBATION'
              ? dateOnly(addCalendarDays(today, rule.support_interval_days))
              : null,
          notice_ref: `notice-${dto.intent_id}`,
          appeal_until: addDays(now, rule.appeal_window_days),
          version_no: (latest?.version_no ?? 0) + 1,
          supersedes_id: dto.supersedes_id ?? null,
          intent_id: dto.intent_id,
        },
        select: SELECT,
      });
      if (dto.kind === 'DISCONTINUATION') {
        await closeMembership(tx, ctx, dto.learner_ref, dateOnly(today));
      }
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_progression_decision',
        created.id,
        {
          kind: dto.kind,
          version_no: created.version_no,
        },
      );
      return created;
    });
  }
}
