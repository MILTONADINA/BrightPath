import { requireOtherApplicant } from './applicant-identity.helper';
import { loadCase } from './tertiary-case.helper';
import { beforeEffect, requireTertiaryDuty } from './tertiary-authority.helper';
import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryOfferResponseDto } from './dto/tertiary-admission.dto';
import {
  auditTertiary,
  createIdempotent,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const RESPONSE_SELECT = {
  note: true,
  id: true,
  decision_id: true,
  case_id: true,
  response: true,
  responded_by: true,
} as const;

/** Case status each response moves the case to. Never an enrolment or a payment claim. */
const RESPONSE_STATUS = {
  ACCEPT: 'OFFER_ACCEPTED',
  DECLINE: 'OFFER_DECLINED',
  REQUEST_CORRECTION: 'UNDER_REVIEW',
} as const;

/**
 * Offer responses (FR-003): accept, decline or request correction of the exact
 * offer version. Idempotent by intent; a response to an expired offer is
 * refused (409) and the offer can only be reissued by a new human decision. A
 * response by itself never creates an enrolment or claims payment.
 */
@Injectable()
export class TertiaryOfferResponseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async respond(
    actor: TertiaryActor,
    decisionId: string,
    dto: TertiaryOfferResponseDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_offer_responses.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: RESPONSE_SELECT,
        }),
      expected: {
        responded_by: ctx.actorId,
        note: dto.note ?? null,
        decision_id: decisionId,
        response: dto.response,
      },
      create: () => this.write(ctx, decisionId, dto),
    });
    if (replayed)
      await this.prisma.$transaction(async (tx) => {
        await requireTertiaryDuty(tx, ctx, 'tertiary.offer.respond');
        const admission = await loadCase(tx, ctx, row.case_id);
        if (admission.applicant_ref !== dto.applicant_ref)
          throw beforeEffect(tertiaryNotFound('Offer'));
        await requireOtherApplicant(tx, ctx, admission);
      });
    return {
      id: row.id,
      decision_id: row.decision_id,
      case_id: row.case_id,
      response: row.response,
      replayed,
    };
  }

  private async write(
    ctx: TertiaryCtx,
    decisionId: string,
    dto: TertiaryOfferResponseDto,
  ) {
    const outcome = await this.prisma.$transaction(async (tx) => {
      await requireTertiaryDuty(tx, ctx, 'tertiary.offer.respond');
      const decision = await tx.tertiary_admission_decisions.findFirst({
        where: { id: decisionId, ...scopeWhere(ctx), outcome: 'OFFER' },
        select: {
          id: true,
          case_id: true,
          base_version: true,
          offer_expires_at: true,
        },
      });
      if (!decision) throw beforeEffect(tertiaryNotFound('Offer'));
      const admissionCase = await tx.tertiary_admission_cases.findFirst({
        where: {
          id: decision.case_id,
          ...scopeWhere(ctx),
          applicant_ref: dto.applicant_ref,
        },
        select: {
          id: true,
          status: true,
          version: true,
          applicant_ref: true,
          applicant_user_id: true,
        },
      });
      // The verified applicant for THIS offer: another applicant's ref is opaque.
      if (!admissionCase) throw beforeEffect(tertiaryNotFound('Offer'));
      await requireOtherApplicant(tx, ctx, admissionCase);
      if (decision.base_version !== dto.offer_version) {
        throw beforeEffect(
          stateConflict('This is not the current version of the offer'),
        );
      }
      const expiresAt = decision.offer_expires_at;
      if (expiresAt && tertiaryClock.now().getTime() >= expiresAt.getTime()) {
        await tx.tertiary_admission_cases.updateMany({
          where: {
            id: admissionCase.id,
            ...scopeWhere(ctx),
            status: 'OFFERED',
          },
          data: { status: 'EXPIRED', version: admissionCase.version + 1 },
        });
        // Expiry is committed with this transaction; the refusal is raised after it.
        return 'expired' as const;
      }
      if (admissionCase.status !== 'OFFERED') {
        throw beforeEffect(stateConflict('This offer already has a response'));
      }
      const created = await tx.tertiary_offer_responses.create({
        data: {
          ...scopeWhere(ctx),
          decision_id: decision.id,
          case_id: admissionCase.id,
          response: dto.response,
          note: dto.note ?? null,
          responded_by: ctx.actorId,
          intent_id: dto.intent_id,
        },
        select: RESPONSE_SELECT,
      });
      await tx.tertiary_admission_cases.update({
        where: { id: admissionCase.id, ...scopeWhere(ctx) },
        data: {
          status: RESPONSE_STATUS[dto.response],
          version: admissionCase.version + 1,
        },
      });
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_offer_response',
        created.id,
        {
          response: dto.response,
        },
      );
      return created;
    });
    if (outcome === 'expired') {
      throw new DomainException(
        ErrorCode.TERTIARY_OFFER_EXPIRED,
        'This offer has expired',
      );
    }
    return outcome;
  }
}
