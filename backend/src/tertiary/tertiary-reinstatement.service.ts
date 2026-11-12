import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryReinstatementDto } from './dto/tertiary-progression.dto';
import { addDays } from './tertiary-case.helper';
import {
  auditTertiary,
  auditTertiaryRefusal,
  createIdempotent,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import { DEFERRAL_SELECT, deferralView } from './tertiary-deferral.service';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import {
  dateOnly,
  reinstatementRefusals,
} from './tertiary-progression-rules.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

/**
 * Reinstatement (FR-017, US-84.8): never a status toggle. The decision
 * revalidates the CURRENT programme availability, prerequisites and approved
 * rules, records the revalidation receipt, applies the current return
 * consequences and supersedes the deferral by link. When revalidation fails it
 * is refused with every exact reason and the deferral history is untouched.
 */
@Injectable()
export class TertiaryReinstatementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async reinstate(
    actor: TertiaryActor,
    deferralId: string,
    dto: TertiaryReinstatementDto,
  ) {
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
        kind: 'REINSTATEMENT',
        supersedes_id: deferralId,
        effective_from: dateOnly(dto.effective_from),
      },
      create: () => this.append(ctx, deferralId, dto),
    });
    return deferralView(row, replayed);
  }

  private async append(
    ctx: TertiaryCtx,
    deferralId: string,
    dto: TertiaryReinstatementDto,
  ) {
    const policies = await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'deferral.reinstate',
    );
    const now = tertiaryClock.now();
    return this.prisma.$transaction(async (tx) => {
      const deferral = await tx.tertiary_deferral_decisions.findFirst({
        where: {
          id: deferralId,
          ...scopeWhere(ctx),
          kind: 'DEFERRAL',
          outcome: 'APPROVED',
        },
        select: DEFERRAL_SELECT,
      });
      if (!deferral) throw tertiaryNotFound('Deferral');
      const latest = await tx.tertiary_deferral_decisions.findFirst({
        where: { learner_ref: deferral.learner_ref, ...scopeWhere(ctx) },
        orderBy: { version_no: 'desc' },
        select: { id: true, version_no: true },
      });
      if (latest?.id !== deferral.id)
        throw stateConflict('This deferral has already been superseded');
      const offering = await tx.tertiary_programme_offerings.findFirst({
        where: { id: deferral.offering_id, ...scopeWhere(ctx) },
        select: { status: true, published_to: true },
      });
      const programme = policies.programme.body as { prerequisites?: string[] };
      const required = programme.prerequisites ?? [];
      const reasons = reinstatementRefusals(
        offering,
        { required, satisfied: dto.satisfied_prerequisites },
        now,
      );
      if (reasons.length > 0) {
        await auditTertiaryRefusal(
          this.audit,
          ctx,
          'tertiary_reinstatement',
          reasons.join('+'),
        );
        throw new DomainException(
          ErrorCode.TERTIARY_REINSTATEMENT_REFUSED,
          'Reinstatement is refused: the current programme rules are not satisfied',
          { reasons },
        );
      }
      const policy = policies.deferral.body as {
        appeal_window_days: number;
        consequences: Record<string, string>;
      };
      const created = await tx.tertiary_deferral_decisions.create({
        data: {
          ...scopeWhere(ctx),
          learner_ref: deferral.learner_ref,
          kind: 'REINSTATEMENT',
          outcome: 'APPROVED',
          offering_id: deferral.offering_id,
          policy_version_id: policies.deferral.id,
          effective_from: dateOnly(dto.effective_from),
          effective_to: null,
          consequences: policy.consequences,
          revalidation: {
            checked_at: now.toISOString(),
            offering_status: offering?.status ?? null,
            prerequisites_required: required,
            policy_changed: policies.deferral.id !== deferral.policy_version_id,
            programme_policy_version_id: policies.programme.id,
          },
          notice_ref: `notice-${dto.intent_id}`,
          appeal_until: addDays(now, policy.appeal_window_days),
          decided_by: ctx.actorId,
          requested_at: now,
          version_no: deferral.version_no + 1,
          supersedes_id: deferral.id,
          intent_id: dto.intent_id,
        },
        select: DEFERRAL_SELECT,
      });
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_reinstatement',
        created.id,
        {
          supersedes_id: deferral.id,
        },
      );
      return created;
    });
  }
}
