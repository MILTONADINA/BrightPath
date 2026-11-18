import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryClearanceDto,
  TertiaryClearanceRestrictionDto,
} from './dto/tertiary-progression.dto';
import { addDays } from './tertiary-case.helper';
import {
  auditTertiary,
  auditTertiaryRefusal,
  createIdempotent,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import {
  clearanceView as view,
  type ClearanceFacts,
} from './tertiary-clearance-view.helper';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import { clearanceMayRestrict } from './tertiary-progression-rules.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const SELECT = {
  id: true,
  learner_ref: true,
  kind: true,
  status: true,
  restriction_scope: true,
  notice_ref: true,
  appeal_until: true,
  version_no: true,
  supersedes_id: true,
} as const;

/**
 * Administrative clearance (FR-010, US-84.9): debt, library, accommodation
 * and ceremony-logistics obligations are records kept apart from earned
 * academic results. Recording or clearing one never reads or writes an award,
 * classification or result. A restriction is a separate, separately authorised
 * act that needs the exact clearance policy, its minimum impact, a notice and
 * an appeal window.
 */
@Injectable()
export class TertiaryClearanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async record(actor: TertiaryActor, dto: TertiaryClearanceDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    return this.write(ctx, { ...dto, status: dto.status });
  }

  async restrict(actor: TertiaryActor, dto: TertiaryClearanceRestrictionDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const policies = await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'clearance.restrict',
      { clearance: dto.policy_version_id },
    );
    const body = policies.clearance.body as {
      kinds: string[];
      minimum_impact: string;
      appeal_window_days: number;
    };
    if (!clearanceMayRestrict(body, dto.kind, dto.restriction_scope)) {
      await auditTertiaryRefusal(
        this.audit,
        ctx,
        'tertiary_clearance',
        'restriction_outside_policy',
      );
      throw new DomainException(
        ErrorCode.TERTIARY_RESTRICTION_REFUSED,
        'The restriction is outside what the clearance policy allows',
        { policy: 'clearance' },
      );
    }
    return this.write(ctx, {
      ...dto,
      status: 'RESTRICTED',
      policy_version_id: policies.clearance.id,
      notice_ref: `notice-${dto.intent_id}`,
      appeal_until: addDays(tertiaryClock.now(), body.appeal_window_days),
    });
  }

  private async write(ctx: TertiaryCtx, facts: ClearanceFacts) {
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_clearances.findFirst({
          where: { ...scopeWhere(ctx), intent_id: facts.intent_id },
          select: SELECT,
        }),
      expected: {
        learner_ref: facts.learner_ref,
        kind: facts.kind,
        status: facts.status,
        restriction_scope: facts.restriction_scope ?? null,
      },
      create: () =>
        this.prisma.$transaction(async (tx) => {
          const latest = await tx.tertiary_clearances.findFirst({
            where: {
              learner_ref: facts.learner_ref,
              kind: facts.kind,
              ...scopeWhere(ctx),
            },
            orderBy: { version_no: 'desc' },
            select: { id: true, version_no: true },
          });
          if ((latest?.id ?? null) !== (facts.supersedes_id ?? null)) {
            throw stateConflict(
              'A change must name the latest clearance record',
            );
          }
          const created = await tx.tertiary_clearances.create({
            data: {
              ...scopeWhere(ctx),
              learner_ref: facts.learner_ref,
              kind: facts.kind,
              status: facts.status,
              policy_version_id: facts.policy_version_id ?? null,
              restriction_scope: facts.restriction_scope ?? null,
              notice_ref: facts.notice_ref ?? null,
              appeal_until: facts.appeal_until ?? null,
              version_no: (latest?.version_no ?? 0) + 1,
              supersedes_id: facts.supersedes_id ?? null,
              recorded_by: ctx.actorId,
              intent_id: facts.intent_id,
            },
            select: SELECT,
          });
          await auditTertiary(
            this.audit,
            ctx,
            tx,
            'tertiary_clearance',
            created.id,
            {
              status: facts.status,
            },
          );
          return created;
        }),
    });
    return view(row, replayed);
  }
}
