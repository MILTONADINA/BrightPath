import {
  applicantIdentity,
  requireOtherApplicant,
} from './applicant-identity.helper';
import { beforeEffect, requireTertiaryDuty } from './tertiary-authority.helper';
import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { toJsonValue } from './tertiary-json.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryPacketQueryDto,
  TertiarySubmitApplicationDto,
} from './dto/tertiary-admission.dto';
import {
  reviewerConflict,
  reviewerPacketEvidence,
} from './tertiary-admission-rules.helper';
import { caseEvidence, caseView, loadCase } from './tertiary-case.helper';
import { auditTertiary, createIdempotent } from './tertiary-db.helper';
import { loadTertiaryProfile } from './tertiary-policy-store.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  type TertiaryActor,
} from './tertiary-scope.helper';

const NEW_CASE_SELECT = {
  submitted_by: true,
  applicant_user_id: true,
  declared_conflict_user_ids: true,
  evidence: true,
  id: true,
  offering_id: true,
  applicant_ref: true,
  status: true,
  version: true,
  evidence_status: true,
} as const;

/**
 * Admission cases (FR-002). A case is the tertiary admission aggregate; it is
 * NOT the counselling `university_applications` list and not a school
 * admission. Submission is staff-recorded until a later profile adds applicant
 * identity (LB-08).
 */
@Injectable()
export class TertiaryAdmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async submit(actor: TertiaryActor, dto: TertiarySubmitApplicationDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_admission_cases.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: NEW_CASE_SELECT,
        }),
      expected: {
        submitted_by: ctx.actorId,
        applicant_user_id: dto.applicant_user_id ?? null,
        declared_conflict_user_ids: dto.declared_conflict_user_ids ?? [],
        evidence: dto.evidence,
        offering_id: dto.offering_id,
        applicant_ref: dto.applicant_ref,
      },
      create: () =>
        this.prisma.$transaction(async (tx) => {
          await requireTertiaryDuty(tx, ctx, 'tertiary.application.submit');
          const offering = await tx.tertiary_programme_offerings.findFirst({
            where: {
              id: dto.offering_id,
              ...scopeWhere(ctx),
              status: 'published',
            },
            select: { id: true },
          });
          if (!offering) {
            throw beforeEffect(
              new DomainException(
                ErrorCode.TERTIARY_NOT_FOUND,
                'Programme offering not found',
              ),
            );
          }
          // A person of this school, and never the sender.
          await requireOtherApplicant(tx, ctx, {
            applicant_ref: dto.applicant_ref,
            applicant_user_id: null,
          });
          const created = await tx.tertiary_admission_cases.create({
            data: {
              ...scopeWhere(ctx),
              offering_id: dto.offering_id,
              applicant_ref: dto.applicant_ref,
              applicant_user_id: dto.applicant_user_id ?? null,
              declared_conflict_user_ids: dto.declared_conflict_user_ids ?? [],
              status: 'SUBMITTED',
              version: 1,
              evidence: toJsonValue(dto.evidence) ?? [],
              evidence_status: 'VALID',
              submitted_by: ctx.actorId,
              intent_id: dto.intent_id,
            },
            select: NEW_CASE_SELECT,
          });
          await auditTertiary(
            this.audit,
            ctx,
            tx,
            'tertiary_admission_case',
            created.id,
          );
          return created;
        }),
    });
    if (replayed)
      await this.prisma.$transaction((tx) =>
        requireTertiaryDuty(tx, ctx, 'tertiary.application.submit'),
      );
    return { ...caseView(row), replayed };
  }

  /**
   * The reviewer packet: criteria version, status and ONLY the allowlisted
   * evidence fields. A conflicted reviewer gets the banner and no evidence.
   */
  async packet(
    actor: TertiaryActor,
    id: string,
    query: TertiaryPacketQueryDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    const admissionCase = await loadCase(this.prisma, ctx, id);
    const conflict =
      reviewerConflict(admissionCase, ctx.actorId) ??
      ((await applicantIdentity(this.prisma, ctx, admissionCase)) === 'self'
        ? 'applicant'
        : null);
    const profile = await loadTertiaryProfile(this.prisma, ctx, ['programme']);
    return {
      ...caseView(admissionCase),
      criteria_version_id: profile.programme?.id ?? null,
      reviewer_conflicted: conflict !== null,
      evidence: conflict
        ? []
        : reviewerPacketEvidence(caseEvidence(admissionCase)),
    };
  }
}
