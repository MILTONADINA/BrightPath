import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { isUniqueViolation } from '../attendance/attendance-intent.helper';
import {
  TertiaryJoinWaitlistDto,
  TertiaryReleasePlaceDto,
} from './dto/tertiary-waitlist.dto';
import {
  nextWaitlistPosition,
  waitlistOfferCount,
} from './tertiary-admission-rules.helper';
import { addMinutes, loadCase } from './tertiary-case.helper';
import {
  auditTertiary,
  createIdempotent,
  intentConflict,
  intentMatches,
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

const OFFER_SELECT = {
  id: true,
  offering_id: true,
  position_id: true,
  release_ref: true,
  state: true,
  expires_at: true,
} as const;

const POSITION_SELECT = {
  id: true,
  case_id: true,
  priority_rank: true,
  state: true,
  created_at: true,
} as const;

function offerView(row: {
  id: string;
  release_ref: string;
  state: string;
  expires_at: Date;
}) {
  return {
    id: row.id,
    release_ref: row.release_ref,
    state: row.state,
    expires_at: row.expires_at.toISOString(),
  };
}

/**
 * Waitlist (FR-006, US-84.5): a separately authorised, versioned operation under
 * an explicit fairness policy. Two workers that observe one released place
 * produce at most one CURRENT bounded offer (unique partial index); the loser
 * is told no new offer was issued and no applicant position moves. An offer
 * never enrols anyone.
 */
@Injectable()
export class TertiaryWaitlistService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async join(
    actor: TertiaryActor,
    offeringId: string,
    dto: TertiaryJoinWaitlistDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_admission_waitlist_positions.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: { ...POSITION_SELECT, case_id: true },
        }),
      expected: { case_id: dto.case_id },
      create: () => this.enqueue(ctx, offeringId, dto),
    });
    return {
      id: row.id,
      case_id: row.case_id,
      priority_rank: row.priority_rank,
      state: row.state,
      replayed,
    };
  }

  private async enqueue(
    ctx: TertiaryCtx,
    offeringId: string,
    dto: TertiaryJoinWaitlistDto,
  ) {
    const policies = await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'admission.waitlist',
    );
    return this.prisma.$transaction(async (tx) => {
      const admissionCase = await loadCase(tx, ctx, dto.case_id);
      if (
        admissionCase.offering_id !== offeringId ||
        admissionCase.status !== 'WAITLISTED'
      ) {
        throw stateConflict(
          'Only a waitlisted application of this offering can join its waitlist',
        );
      }
      const last = await tx.tertiary_admission_waitlist_positions.findFirst({
        where: { offering_id: offeringId, ...scopeWhere(ctx) },
        orderBy: { priority_rank: 'desc' },
        select: { priority_rank: true },
      });
      const created = await tx.tertiary_admission_waitlist_positions.create({
        data: {
          ...scopeWhere(ctx),
          offering_id: offeringId,
          case_id: dto.case_id,
          priority_rank: (last?.priority_rank ?? 0) + 1,
          policy_version_id: policies.waitlist.id,
          state: 'WAITING',
          intent_id: dto.intent_id,
        },
        select: POSITION_SELECT,
      });
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_waitlist_position',
        created.id,
      );
      return created;
    });
  }
}
