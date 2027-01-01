import { requireOtherApplicant } from './applicant-identity.helper';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { openMembership } from './programme-membership.helper';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryEnrolDto } from './dto/tertiary-enrolment.dto';
import { loadCase } from './tertiary-case.helper';
import {
  auditTertiary,
  createIdempotent,
  stateConflict,
} from './tertiary-db.helper';
import { beforeEffect, requireTertiaryDuty } from './tertiary-authority.helper';
import { TertiaryIdentifierService } from './tertiary-identifier.service';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const ENROLMENT_SELECT = {
  enrolled_by: true,
  id: true,
  case_id: true,
  learner_ref: true,
  state: true,
} as const;

/**
 * Enrolment commit (FR-007, FR-003): an accepted offer is not an enrolment. The
 * enrolment is committed first; the admission number is allocated by the server
 * only afterwards and is never client-supplied. When the identifier cannot be
 * allocated yet (no approved format) the enrolment stands with the number
 * pending, and a retry returns the same value once it exists.
 */
@Injectable()
export class TertiaryEnrolmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly identifiers: TertiaryIdentifierService,
  ) {}

  async enrol(actor: TertiaryActor, dto: TertiaryEnrolDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_enrolments.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: ENROLMENT_SELECT,
        }),
      expected: {
        enrolled_by: ctx.actorId,
        case_id: dto.case_id,
        learner_ref: dto.learner_ref,
      },
      create: () => this.commit(ctx, dto),
    });
    let admissionNumber: string | null = null;
    try {
      admissionNumber = (
        await this.identifiers.allocate(ctx, row.id, dto.intent_id)
      ).admission_number;
    } catch (error) {
      // The number has not been written, but the enrolment has committed.
      // Never release the HTTP key on the allocator's no-effect marker.
      if (error instanceof ForbiddenException)
        throw new ForbiddenException(error.getResponse());
      const pending =
        error instanceof DomainException &&
        (error.code === ErrorCode.TERTIARY_POLICY_MISSING ||
          error.code === ErrorCode.TERTIARY_POLICY_INVALID);
      if (!pending) {
        if (error instanceof DomainException)
          throw new DomainException(error.code, error.message, error.details);
        throw error;
      }
    }
    return {
      id: row.id,
      case_id: row.case_id,
      learner_ref: row.learner_ref,
      state: row.state,
      admission_number: admissionNumber,
      identifier_pending: admissionNumber === null,
      replayed,
    };
  }

  private async commit(ctx: TertiaryCtx, dto: TertiaryEnrolDto) {
    await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'enrolment.commit',
    );
    return this.prisma.$transaction(
      async (tx) => {
        await requireTertiaryDuty(tx, ctx, 'tertiary.enrolment.create');
        const admissionCase = await loadCase(tx, ctx, dto.case_id);
        if (
          admissionCase.status !== 'OFFER_ACCEPTED' ||
          admissionCase.evidence_status !== 'VALID'
        ) {
          throw beforeEffect(
            stateConflict(
              'Only an accepted offer over valid evidence can be enrolled',
            ),
          );
        }
        await requireOtherApplicant(tx, ctx, admissionCase);
        const created = await tx.tertiary_enrolments.create({
          data: {
            ...scopeWhere(ctx),
            case_id: dto.case_id,
            learner_ref: dto.learner_ref,
            state: 'COMMITTED',
            enrolled_by: ctx.actorId,
            intent_id: dto.intent_id,
          },
          select: ENROLMENT_SELECT,
        });
        await openMembership(
          tx,
          ctx,
          admissionCase,
          dto.learner_ref,
          created.id,
        );
        await auditTertiary(
          this.audit,
          ctx,
          tx,
          'tertiary_enrolment',
          created.id,
        );
        return created;
      },
      // Each statement after the grant lock sees the latest committed authority.
      { isolationLevel: 'ReadCommitted' },
    );
  }
}
