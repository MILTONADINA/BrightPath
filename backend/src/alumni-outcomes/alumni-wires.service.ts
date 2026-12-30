import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AlumniOutcomesContext,
  auditAlumniOutcomes,
  leafWhere,
  recordAlumniOutcomesSignal,
} from './alumni-outcomes-scope.helper';
import {
  assertFaithfulReplay,
  isUniqueViolation,
  requestDigest,
} from './alumni-outcomes-intent.helper';
import {
  evaluateWirePrerequisites,
  reconciliationOpen,
  WireAttemptState,
} from './alumni-wire-prerequisite.helper';
import { wirePrerequisiteInForce } from './governed-evidence/wire-prerequisite-steps';
import type { AlumniOutcomesInitiateWireDto } from './dto/alumni-outcomes-wire.dto';

const ATTEMPT = {
  id: true,
  intent_id: true,
  state: true,
  denial_reasons: true,
  reconciliation_ref: true,
  request_digest: true,
  currency: true,
  amount_minor: true,
} as const;

type AttemptRow = Prisma.alumni_wire_attemptsGetPayload<{
  select: typeof ATTEMPT;
}>;

function attemptView(row: AttemptRow) {
  return {
    intent_id: row.intent_id,
    state: row.state as WireAttemptState,
    denial_reasons: row.denial_reasons,
    reconciliation_ref: row.reconciliation_ref,
    reconciliation_open: reconciliationOpen(row.state as WireAttemptState),
    currency: row.currency,
    amount_minor: row.amount_minor.toString(),
  };
}

/** FR-008 / FR-009: wire initiation denies; reconciliation stays readable. */
@Injectable()
export class AlumniWiresService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Every attempt is recorded once under its intent with its denial reasons
   * (in the same transaction as its audit). A replay answers the recorded
   * outcome; it never creates a new effect, and an INDETERMINATE prior
   * attempt is returned for reconciliation instead of being retried.
   */
  async initiate(
    ctx: AlumniOutcomesContext,
    dto: AlumniOutcomesInitiateWireDto,
  ) {
    const { intent_id, organization_id, ...request } = dto;
    void organization_id;
    const digest = requestDigest(request);
    const prior = await this.findAttempt(ctx, intent_id);
    if (assertFaithfulReplay(prior, digest) && prior) return this.answer(prior);
    recordAlumniOutcomesSignal('alumni_wire_attempt_total', 'initiate');
    let row: AttemptRow;
    try {
      row = await this.prisma.$transaction(async (tx) => {
        // FR-018: the version in force as of this attempt's own transaction.
        const prerequisite = COUNTRY_SAFE.test(request.country_code)
          ? await wirePrerequisiteInForce(
              tx,
              ctx,
              request.country_code,
              request.currency,
            )
          : null;
        const reasons = evaluateWirePrerequisites(request, prerequisite);
        for (const reason of reasons) {
          recordAlumniOutcomesSignal('alumni_wire_denied_total', reason);
        }
        const created = await tx.alumni_wire_attempts.create({
          data: {
            ...leafWhere(ctx),
            intent_id,
            request_digest: digest,
            country_code: request.country_code,
            currency: request.currency,
            amount_minor: new Prisma.Decimal(request.amount_minor),
            state: 'DENIED',
            denial_reasons: reasons,
            created_by: ctx.actorId,
          },
          select: ATTEMPT,
        });
        await auditAlumniOutcomes(
          tx,
          ctx,
          'alumni.wire.denied',
          {
            type: 'alumni_wire_attempt',
            id: created.id,
          },
          { reasons },
        );
        return created;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.findAttempt(ctx, intent_id);
      if (!raced) throw error;
      assertFaithfulReplay(raced, digest);
      row = raced;
    }
    return this.answer(row);
  }

  async reconcile(ctx: AlumniOutcomesContext, intentId: string) {
    const row = await this.findAttempt(ctx, intentId);
    if (!row) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Wire attempt not found.',
      );
    }
    return attemptView(row);
  }

  private findAttempt(ctx: AlumniOutcomesContext, intentId: string) {
    return this.prisma.alumni_wire_attempts.findFirst({
      where: { ...leafWhere(ctx), intent_id: intentId },
      select: ATTEMPT,
    });
  }

  private answer(row: AttemptRow) {
    if (row.state === 'DENIED') {
      throw new DomainException(
        ErrorCode.ALUMNI_WIRE_PREREQUISITE_MISSING,
        'International transfers are not available.',
        { intent_id: row.intent_id, reasons: row.denial_reasons },
      );
    }
    return attemptView(row);
  }
}

const COUNTRY_SAFE = /^[A-Z]{2}$/;
