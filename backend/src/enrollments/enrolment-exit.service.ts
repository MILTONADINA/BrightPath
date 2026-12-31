import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { withdrawalGrantActor } from './enrolment-exit-grant.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  END_SELECT,
  membershipExitOf,
} from '../enrolment-read/membership-exit.helper';
import {
  intentReused,
  isUniqueViolation,
  requestDigest,
  type DomainPersistenceActor,
} from '../domain-persistence/domain-persistence-identity.helper';
import type { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';
import type { EnrolmentExitView } from './dto/enrolment-exit-response.dto';
import {
  discloseEnrolmentExit,
  readEnrolmentExit,
  resolveEnrolmentExitCtx,
  toEnrolmentExitView,
  type EnrolmentExitCtx,
} from './enrolment-exit-scope.helper';
import {
  assertMinimalWithdrawalInput,
  writeEnrolmentExit,
} from './enrolment-exit-write.helper';

/**
 * BP-PROGRESSION-WITHDRAW-001 (feature 14): end ONE active enrolment at an
 * explicit effective time and reason. Only active operational memberships
 * close; financial, academic and audit history is retained; a replay of the
 * same intent_id returns the same body. Withdrawal is only ever this explicit
 * human request: no score, attendance or balance change reaches it (0210-R04),
 * no allegation input exists (0213-R01), no exit interview is required (0557),
 * and obligations, published grades and re-entry paths are left untouched.
 * Corrections append a linked fact (enrolment-exit-correction.helper.ts;
 * disabled pending the open route/table question).
 */
@Injectable()
export class EnrolmentExitService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async withdraw(
    actor: DomainPersistenceActor,
    enrolmentId: string,
    dto: WithdrawEnrollmentDto,
  ): Promise<EnrolmentExitView> {
    assertMinimalWithdrawalInput(dto);
    actor = await withdrawalGrantActor(this.prisma, actor);
    const ctx = await resolveEnrolmentExitCtx(this.prisma, actor, enrolmentId);
    const effectiveAt = new Date(dto.effective_at);
    const digest = requestDigest({
      enrolment_id: enrolmentId,
      effective_at: effectiveAt.toISOString(),
      reason_code: dto.reason_code,
      reason_text: dto.reason_text ?? null,
    });
    const replay = await this.replay(actor, ctx, dto.intent_id, digest);
    if (replay) return replay;
    const now = new Date();
    if (effectiveAt.getTime() > now.getTime()) {
      // Scheduling a future cutoff is not specified; only past/now is applied.
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'effective_at must not be in the future',
      );
    }
    const effectiveDay = await startOfTenantLocalDay(
      this.prisma,
      ctx.tenantId,
      effectiveAt,
    );
    try {
      const { exit, events } = await this.prisma.$transaction((tx) =>
        writeEnrolmentExit(tx, this.audit, {
          ctx,
          dto,
          digest,
          effectiveAt,
          effectiveDay,
          now,
        }),
      );
      return toEnrolmentExitView(exit, events);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // A concurrent request with the same intent committed first: replay it.
      const raced = await this.replay(actor, ctx, dto.intent_id, digest);
      if (raced) return raced;
      throw new DomainException(
        ErrorCode.ENROLMENT_EXIT_NOT_ACTIVE,
        'Enrollment already has a recorded exit',
      );
    }
  }

  async read(
    actor: DomainPersistenceActor,
    enrolmentId: string,
  ): Promise<EnrolmentExitView> {
    const ctx = await resolveEnrolmentExitCtx(this.prisma, actor, enrolmentId);
    const exit = await this.recorded(ctx, { enrolment_id: ctx.enrolmentId });
    // Same opaque 404 for a missing, foreign or null-scope exit row (FR-003).
    return discloseEnrolmentExit(actor, ctx, exit);
  }

  /**
   * The stored exit, from the enrolment's own store. The membership end fact is
   * read inside the class so the date-field inventory (INV-VERIFY-078) sees
   * the routes that answer its `ended_on`.
   */
  private async recorded(
    ctx: EnrolmentExitCtx,
    where: { enrolment_id: string } | { intent_id: string },
  ) {
    if (ctx.store !== 'membership') {
      return readEnrolmentExit(this.prisma, ctx, where);
    }
    const end = await this.prisma.enrolment_membership_ends.findFirst({
      where: {
        ...('intent_id' in where
          ? where
          : { membership_id: where.enrolment_id }),
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
      },
      select: END_SELECT,
    });
    return end ? membershipExitOf(end) : null;
  }

  private async replay(
    actor: DomainPersistenceActor,
    ctx: EnrolmentExitCtx,
    intentId: string,
    digest: string,
  ): Promise<EnrolmentExitView | null> {
    const prior = await this.prisma.enrolment_exits.findFirst({
      where: { tenant_id: ctx.tenantId, intent_id: intentId },
      select: {
        organization_id: true,
        enrolment_id: true,
        request_digest: true,
      },
    });
    if (!prior) return null;
    if (
      prior.organization_id !== ctx.organizationId ||
      prior.enrolment_id !== ctx.enrolmentId ||
      prior.request_digest !== digest
    ) {
      throw intentReused();
    }
    const exit = await this.recorded(ctx, { intent_id: intentId });
    if (!exit) throw intentReused();
    return discloseEnrolmentExit(actor, ctx, exit);
  }
}
