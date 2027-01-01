import { requireTertiaryDuty } from './tertiary-authority.helper';
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryRecordDecisionDto } from './dto/tertiary-admission.dto';
import {
  DECIDABLE_CASE_STATUSES,
  OUTCOME_CASE_STATUS,
} from './tertiary-admission-rules.helper';
import { resolveDecisionOutcome } from './tertiary-admission-decision.helper';
import { addDays, CASE_SELECT } from './tertiary-case.helper';
import {
  auditTertiary,
  createIdempotent,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const DECISION_SELECT = {
  id: true,
  case_id: true,
  base_version: true,
  outcome: true,
  reason: true,
  notice_ref: true,
  appeal_until: true,
  offer_expires_at: true,
} as const;

function decisionView(row: {
  id: string;
  case_id: string;
  base_version: number;
  outcome: string;
  notice_ref: string;
  appeal_until: Date;
  offer_expires_at: Date | null;
}) {
  return {
    id: row.id,
    case_id: row.case_id,
    base_version: row.base_version,
    outcome: row.outcome,
    notice_ref: row.notice_ref,
    appeal_until: row.appeal_until.toISOString(),
    offer_expires_at: row.offer_expires_at?.toISOString() ?? null,
  };
}

/**
 * Human admission decisions (FR-002, FR-003). A decision is a conflict-checked
 * reviewer's reasoned outcome over exact evidence under the exact current
 * programme criteria; it retains notice, expiry and appeal from the approved
 * programme policy (never a default) and is append-only.
 */
@Injectable()
export class TertiaryAdmissionDecisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async record(
    actor: TertiaryActor,
    caseId: string,
    dto: TertiaryRecordDecisionDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_admission_decisions.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: DECISION_SELECT,
        }),
      expected: {
        case_id: caseId,
        base_version: dto.base_version,
        reason: dto.reason,
      },
      create: () => this.decide(ctx, caseId, dto),
    });
    return { ...decisionView(row), replayed };
  }

  private async decide(
    ctx: TertiaryCtx,
    caseId: string,
    dto: TertiaryRecordDecisionDto,
  ) {
    const policies = await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'admission.review',
      { programme: dto.criteria_version_id },
    );
    const programme = policies.programme.body as {
      appeal_window_days: number;
      offer_validity_days: number;
    };
    return this.prisma.$transaction(async (tx) => {
      await requireTertiaryDuty(tx, ctx, 'tertiary.application.review');
      const found = await tx.tertiary_admission_cases.findFirst({
        where: { id: caseId, ...scopeWhere(ctx) },
        select: CASE_SELECT,
      });
      if (!found) throw tertiaryNotFound('Application');
      if (found.version !== dto.base_version) {
        throw stateConflict('The application changed; reload and decide again');
      }
      if (
        !(DECIDABLE_CASE_STATUSES as readonly string[]).includes(found.status)
      ) {
        throw stateConflict('This application is not awaiting a decision');
      }
      const latestEquivalency =
        await tx.tertiary_equivalency_decisions.findFirst({
          where: { case_id: caseId, ...scopeWhere(ctx) },
          orderBy: { version_no: 'desc' },
          select: { outcome: true },
        });
      const { outcome, reason } = await resolveDecisionOutcome(
        this.audit,
        ctx,
        found,
        dto,
        latestEquivalency?.outcome ?? null,
      );
      const now = tertiaryClock.now();
      const decisionId = randomUUID();
      const created = await tx.tertiary_admission_decisions.create({
        data: {
          id: decisionId,
          ...scopeWhere(ctx),
          case_id: caseId,
          base_version: dto.base_version,
          outcome,
          reason,
          criteria_version_id: dto.criteria_version_id,
          reviewer_id: ctx.actorId,
          conflict_receipt: {
            checked_at: now.toISOString(),
            reviewer_id: ctx.actorId,
            conflict: null,
          },
          notice_ref: `notice-${decisionId}`,
          appeal_until: addDays(now, programme.appeal_window_days),
          offer_expires_at:
            outcome === 'OFFER'
              ? addDays(now, programme.offer_validity_days)
              : null,
          intent_id: dto.intent_id,
        },
        select: DECISION_SELECT,
      });
      const moved = await tx.tertiary_admission_cases.updateMany({
        where: { id: caseId, ...scopeWhere(ctx), version: dto.base_version },
        data: {
          status: OUTCOME_CASE_STATUS[outcome],
          version: dto.base_version + 1,
        },
      });
      if (moved.count !== 1)
        throw stateConflict('The application changed; reload and decide again');
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_admission_decision',
        created.id,
        {
          outcome,
          requested: dto.outcome,
        },
      );
      return created;
    });
  }
}
