import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryDeferralDecisionDto } from './dto/tertiary-progression.dto';
import { addDays } from './tertiary-case.helper';
import {
  assertNotSelf,
  auditTertiary,
  createIdempotent,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import {
  dateOnly,
  deferralIntervalAllowed,
} from './tertiary-progression-rules.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

export const DEFERRAL_SELECT = {
  id: true,
  learner_ref: true,
  kind: true,
  outcome: true,
  offering_id: true,
  policy_version_id: true,
  effective_from: true,
  effective_to: true,
  consequences: true,
  notice_ref: true,
  appeal_until: true,
  version_no: true,
  supersedes_id: true,
} as const;

export function deferralView(
  row: {
    id: string;
    kind: string;
    outcome: string;
    effective_from: Date;
    effective_to: Date | null;
    notice_ref: string;
    appeal_until: Date;
    version_no: number;
    supersedes_id: string | null;
  },
  replayed: boolean,
) {
  return {
    id: row.id,
    kind: row.kind,
    outcome: row.outcome,
    effective_from: row.effective_from.toISOString().slice(0, 10),
    effective_to: row.effective_to?.toISOString().slice(0, 10) ?? null,
    notice_ref: row.notice_ref,
    appeal_until: row.appeal_until.toISOString(),
    version_no: row.version_no,
    supersedes_id: row.supersedes_id,
    replayed,
  };
}

/**
 * Deferral decisions (FR-009, FR-017, US-84.8): a versioned decision by a
 * current, conflict-checked decision-maker. The protected reason is stored in
 * its own restricted table; the interval is explicit and bounded by the
 * approved policy (no default duration); the academic, fee, access and return
 * consequences are copied from that policy, never supplied by the caller.
 */
@Injectable()
export class TertiaryDeferralService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async decide(actor: TertiaryActor, dto: TertiaryDeferralDecisionDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_deferral_decisions.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: DEFERRAL_SELECT,
        }),
      expected: {
        learner_ref: dto.learner_ref,
        kind: 'DEFERRAL',
        outcome: dto.outcome,
        effective_from: dateOnly(dto.effective_from),
        effective_to: dateOnly(dto.effective_to),
      },
      create: () => this.append(ctx, dto),
    });
    return deferralView(row, replayed);
  }

  private async append(ctx: TertiaryCtx, dto: TertiaryDeferralDecisionDto) {
    await assertNotSelf(
      this.audit,
      ctx,
      dto.learner_user_id,
      'tertiary_deferral_decision',
    );
    const policies = await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'deferral.decide',
      { deferral: dto.policy_version_id },
    );
    const policy = policies.deferral.body as {
      max_interval_days: number;
      appeal_window_days: number;
      consequences: Record<string, string>;
    };
    if (
      dto.outcome === 'APPROVED' &&
      !deferralIntervalAllowed(dto.effective_from, dto.effective_to, policy)
    ) {
      throw new DomainException(
        ErrorCode.TERTIARY_INTERVAL_INVALID,
        'The deferral interval is empty or exceeds the approved policy maximum',
        { policy: 'deferral' },
      );
    }
    const now = tertiaryClock.now();
    return this.prisma.$transaction(async (tx) => {
      const offering = await tx.tertiary_programme_offerings.findFirst({
        where: { id: dto.offering_id, ...scopeWhere(ctx) },
        select: { id: true },
      });
      if (!offering) throw tertiaryNotFound('Programme offering');
      const latest = await tx.tertiary_deferral_decisions.findFirst({
        where: { learner_ref: dto.learner_ref, ...scopeWhere(ctx) },
        orderBy: { version_no: 'desc' },
        select: { id: true, kind: true, outcome: true, version_no: true },
      });
      if (latest?.kind === 'DEFERRAL' && latest.outcome === 'APPROVED') {
        throw stateConflict(
          'This learner is already deferred; reinstate before deferring again',
        );
      }
      const created = await tx.tertiary_deferral_decisions.create({
        data: {
          ...scopeWhere(ctx),
          learner_ref: dto.learner_ref,
          kind: 'DEFERRAL',
          outcome: dto.outcome,
          offering_id: dto.offering_id,
          policy_version_id: policies.deferral.id,
          effective_from: dateOnly(dto.effective_from),
          effective_to: dateOnly(dto.effective_to),
          consequences: policy.consequences,
          notice_ref: `notice-${dto.intent_id}`,
          appeal_until: addDays(now, policy.appeal_window_days),
          decided_by: ctx.actorId,
          requested_at: dto.requested_at,
          version_no: (latest?.version_no ?? 0) + 1,
          supersedes_id: null,
          intent_id: dto.intent_id,
        },
        select: DEFERRAL_SELECT,
      });
      await tx.tertiary_deferral_reasons.create({
        data: {
          ...scopeWhere(ctx),
          deferral_id: created.id,
          reason_text: dto.reason_text,
          evidence_ref: dto.evidence_ref ?? null,
        },
      });
      // The audit fact carries ids and the outcome only: never the protected reason.
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_deferral_decision',
        created.id,
        {
          outcome: dto.outcome,
          version_no: created.version_no,
        },
      );
      return created;
    });
  }
}
