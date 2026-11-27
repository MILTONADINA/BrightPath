import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryWaitlistResponseDto } from './dto/tertiary-waitlist.dto';
import {
  auditTertiary,
  intentConflict,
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
  position_id: true,
  state: true,
  expires_at: true,
  response_history: true,
  intent_id: true,
} as const;

type HistoryEvent = { event: string; at: string; intent_id?: string };

function isHistoryEvent(value: unknown): value is HistoryEvent {
  return (
    typeof value === 'object' &&
    value !== null &&
    'event' in value &&
    typeof value.event === 'string' &&
    'at' in value &&
    typeof value.at === 'string' &&
    (!('intent_id' in value) || typeof value.intent_id === 'string')
  );
}

function historyOf(stored: unknown): HistoryEvent[] {
  return Array.isArray(stored) ? stored.filter(isHistoryEvent) : [];
}

function view(offerId: string, state: string, replayed: boolean) {
  return { offer_id: offerId, state, replayed };
}

/**
 * Waitlist offer responses (FR-006). Idempotent by intent so a lost or
 * duplicated delivery returns the same result. A response after expiry is
 * refused (409), marks only THIS offer expired and applies the policy's
 * on-expiry rule to THIS position; no other applicant's position changes and
 * nobody is enrolled by a response.
 */
@Injectable()
export class TertiaryWaitlistResponseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async respond(
    actor: TertiaryActor,
    offerId: string,
    dto: TertiaryWaitlistResponseDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const policies = await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'admission.waitlist',
    );
    const onExpiry = (policies.waitlist.body as { on_expiry: string })
      .on_expiry;
    const result = await this.prisma.$transaction((tx) =>
      this.apply(tx, ctx, offerId, dto, onExpiry),
    );
    if (result === 'expired') {
      throw new DomainException(
        ErrorCode.TERTIARY_OFFER_EXPIRED,
        'This offer has expired',
      );
    }
    return result;
  }

  private async apply(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    ctx: TertiaryCtx,
    offerId: string,
    dto: TertiaryWaitlistResponseDto,
    onExpiry: string,
  ) {
    const offer = await tx.tertiary_admission_waitlist_offers.findFirst({
      where: { id: offerId, ...scopeWhere(ctx) },
      select: OFFER_SELECT,
    });
    if (!offer) throw tertiaryNotFound('Offer');
    const position = await tx.tertiary_admission_waitlist_positions.findFirst({
      where: { id: offer.position_id, ...scopeWhere(ctx) },
      select: { id: true, case_id: true },
    });
    const admissionCase = position
      ? await tx.tertiary_admission_cases.findFirst({
          where: {
            id: position.case_id,
            ...scopeWhere(ctx),
            applicant_ref: dto.applicant_ref,
          },
          select: { id: true, version: true },
        })
      : null;
    if (!position || !admissionCase) throw tertiaryNotFound('Offer');

    const history = historyOf(offer.response_history);
    const prior = history.find((h) => h.intent_id === dto.intent_id);
    if (prior) {
      if (prior.event !== dto.response) throw intentConflict();
      return view(offer.id, offer.state, true);
    }
    if (offer.state !== 'CURRENT')
      throw stateConflict('This offer is no longer current');

    const now = tertiaryClock.now();
    const expired = now.getTime() >= offer.expires_at.getTime();
    const state = expired
      ? 'EXPIRED'
      : dto.response === 'ACCEPT'
        ? 'ACCEPTED'
        : 'DECLINED';
    const event: HistoryEvent = expired
      ? { event: 'EXPIRED', at: now.toISOString() }
      : {
          event: dto.response,
          at: now.toISOString(),
          intent_id: dto.intent_id,
        };
    await tx.tertiary_admission_waitlist_offers.update({
      where: { id: offer.id, ...scopeWhere(ctx) },
      data: { state, response_history: [...history, event] },
    });
    if (expired) {
      await tx.tertiary_admission_waitlist_positions.update({
        where: { id: position.id, ...scopeWhere(ctx) },
        data: { state: onExpiry === 'retain' ? 'WAITING' : 'WITHDRAWN' },
      });
    } else if (dto.response === 'DECLINE') {
      await tx.tertiary_admission_waitlist_positions.update({
        where: { id: position.id, ...scopeWhere(ctx) },
        data: { state: 'WITHDRAWN' },
      });
    } else {
      await tx.tertiary_admission_cases.update({
        where: { id: admissionCase.id, ...scopeWhere(ctx) },
        data: { status: 'OFFER_ACCEPTED', version: admissionCase.version + 1 },
      });
    }
    await auditTertiary(
      this.audit,
      ctx,
      tx,
      'tertiary_waitlist_offer_response',
      offer.id,
      { state },
    );
    return expired ? ('expired' as const) : view(offer.id, state, false);
  }
}
