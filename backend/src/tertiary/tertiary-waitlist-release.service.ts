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
 * Waitlist release (FR-006, US-84.5): two workers that observe one released
 * place produce at most one CURRENT bounded offer (unique partial index); the
 * loser is told no new offer was issued and no applicant position moves.
 */
@Injectable()
export class TertiaryWaitlistReleaseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Release one place: issue at most one current bounded offer for it. */
  async release(
    actor: TertiaryActor,
    offeringId: string,
    dto: TertiaryReleasePlaceDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const byIntent =
      await this.prisma.tertiary_admission_waitlist_offers.findFirst({
        where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
        select: OFFER_SELECT,
      });
    if (byIntent) {
      if (!intentMatches(byIntent, { release_ref: dto.release_ref }))
        throw intentConflict();
      return { issued: false, replayed: true, offer: offerView(byIntent) };
    }
    const policies = await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'admission.waitlist',
    );
    const policy = policies.waitlist.body as {
      priority_rule: string;
      offer_expiry_minutes: number;
    };
    const offering = await this.prisma.tertiary_programme_offerings.findFirst({
      where: { id: offeringId, ...scopeWhere(ctx), status: 'published' },
      select: { id: true },
    });
    if (!offering) throw tertiaryNotFound('Programme offering');
    const current = await this.currentOffer(ctx, dto.release_ref);
    if (current)
      return { issued: false, replayed: false, offer: offerView(current) };

    const waiting =
      await this.prisma.tertiary_admission_waitlist_positions.findMany({
        where: {
          offering_id: offeringId,
          ...scopeWhere(ctx),
          state: 'WAITING',
        },
        select: POSITION_SELECT,
        orderBy: { priority_rank: 'asc' },
        take: 100,
      });
    const next = nextWaitlistPosition(waiting, policy.priority_rule);
    if (
      !next ||
      waitlistOfferCount({ state: next.state, current_offers: 0 }, policy) === 0
    ) {
      // Another worker may have offered this very place while we read the queue.
      const taken = await this.currentOffer(ctx, dto.release_ref);
      if (taken) {
        return { issued: false, replayed: false, offer: offerView(taken) };
      }
      throw new DomainException(
        ErrorCode.TERTIARY_WAITLIST_NO_CURRENT_OFFER,
        'No applicant is waiting for this place',
      );
    }
    const now = tertiaryClock.now();
    try {
      const offer = await this.prisma.$transaction(async (tx) => {
        // The unique current-offer-per-place index is hit FIRST, so a losing worker
        // fails before it touches any applicant position.
        const created = await tx.tertiary_admission_waitlist_offers.create({
          data: {
            ...scopeWhere(ctx),
            offering_id: offeringId,
            position_id: next.id,
            release_ref: dto.release_ref,
            policy_version_id: policies.waitlist.id,
            state: 'CURRENT',
            expires_at: addMinutes(now, policy.offer_expiry_minutes),
            response_history: [{ event: 'ISSUED', at: now.toISOString() }],
            intent_id: dto.intent_id,
          },
          select: OFFER_SELECT,
        });
        const claimed =
          await tx.tertiary_admission_waitlist_positions.updateMany({
            where: { id: next.id, ...scopeWhere(ctx), state: 'WAITING' },
            data: { state: 'OFFERED' },
          });
        if (claimed.count !== 1)
          throw stateConflict('The waiting applicant changed; retry');
        await auditTertiary(
          this.audit,
          ctx,
          tx,
          'tertiary_waitlist_offer',
          created.id,
        );
        return created;
      });
      return { issued: true, replayed: false, offer: offerView(offer) };
    } catch (error) {
      const lost =
        isUniqueViolation(error) ||
        (error instanceof DomainException &&
          error.code === ErrorCode.TERTIARY_STATE_CONFLICT);
      if (!lost) throw error;
      // Lost the race for this place: the winner's offer stands and no position moved.
      const winner = await this.currentOffer(ctx, dto.release_ref);
      if (!winner) throw error;
      return { issued: false, replayed: false, offer: offerView(winner) };
    }
  }

  private currentOffer(ctx: TertiaryCtx, releaseRef: string) {
    return this.prisma.tertiary_admission_waitlist_offers.findFirst({
      where: { ...scopeWhere(ctx), release_ref: releaseRef, state: 'CURRENT' },
      select: OFFER_SELECT,
    });
  }
}
