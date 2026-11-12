import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryEquivalencyDecisionDto } from './dto/tertiary-admission.dto';
import { equivalencyValid } from './tertiary-admission-rules.helper';
import { caseEvidence, loadCase } from './tertiary-case.helper';
import {
  auditTertiary,
  createIdempotent,
  stateConflict,
} from './tertiary-db.helper';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const EQUIVALENCY_SELECT = {
  id: true,
  case_id: true,
  version_no: true,
  outcome: true,
  credential_state: true,
  credential_hash: true,
  safe_reason: true,
  supersedes_id: true,
} as const;

/**
 * Credential equivalency (FR-004): a versioned, reasoned, immutable decision
 * from the exact credential hash and the exact programme criteria version. A
 * stale, disputed or substituted credential can only stay pending or be
 * refused; a decision that leaves the evidence unusable invalidates dependent
 * admission evidence before enrolment (a linked correction is raised after it).
 */
@Injectable()
export class TertiaryEquivalencyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async decide(actor: TertiaryActor, dto: TertiaryEquivalencyDecisionDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_equivalency_decisions.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: EQUIVALENCY_SELECT,
        }),
      expected: {
        case_id: dto.case_id,
        credential_hash: dto.credential_hash,
        outcome: dto.outcome,
        safe_reason: dto.safe_reason,
      },
      create: () => this.append(ctx, dto),
    });
    return {
      id: row.id,
      case_id: row.case_id,
      version_no: row.version_no,
      outcome: row.outcome,
      supersedes_id: row.supersedes_id,
      replayed,
    };
  }

  private async append(ctx: TertiaryCtx, dto: TertiaryEquivalencyDecisionDto) {
    await requireTransitionPolicies(
      { prisma: this.prisma, audit: this.audit },
      ctx,
      'admission.equivalency',
      { programme: dto.criteria_version_id },
    );
    return this.prisma.$transaction(async (tx) => {
      const admissionCase = await loadCase(tx, ctx, dto.case_id);
      const valid = equivalencyValid(dto, {
        caseEvidenceHashes: caseEvidence(admissionCase).map((e) => e.sha256),
      });
      if (dto.outcome === 'EQUIVALENT' && !valid) {
        throw new DomainException(
          ErrorCode.TERTIARY_EVIDENCE_INVALID,
          'Only a verified credential held by this application can be found equivalent',
        );
      }
      const latest = await tx.tertiary_equivalency_decisions.findFirst({
        where: { case_id: dto.case_id, ...scopeWhere(ctx) },
        orderBy: { version_no: 'desc' },
        select: { id: true, version_no: true },
      });
      if ((latest?.id ?? null) !== (dto.supersedes_id ?? null)) {
        throw stateConflict(
          'A correction must name the latest equivalency decision',
        );
      }
      const created = await tx.tertiary_equivalency_decisions.create({
        data: {
          ...scopeWhere(ctx),
          case_id: dto.case_id,
          version_no: (latest?.version_no ?? 0) + 1,
          credential_hash: dto.credential_hash,
          credential_state: dto.credential_state,
          criteria_version_id: dto.criteria_version_id,
          outcome: dto.outcome,
          safe_reason: dto.safe_reason,
          evaluator_id: ctx.actorId,
          supersedes_id: dto.supersedes_id ?? null,
          intent_id: dto.intent_id,
        },
        select: EQUIVALENCY_SELECT,
      });
      const enrolled = await tx.tertiary_enrolments.findFirst({
        where: { case_id: dto.case_id, ...scopeWhere(ctx) },
        select: { id: true },
      });
      const evidenceStatus =
        dto.outcome === 'EQUIVALENT'
          ? 'VALID'
          : enrolled
            ? 'CORRECTION_RAISED'
            : 'INVALIDATED';
      await tx.tertiary_admission_cases.update({
        where: { id: dto.case_id, ...scopeWhere(ctx) },
        data: { evidence_status: evidenceStatus },
      });
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_equivalency_decision',
        created.id,
        {
          outcome: dto.outcome,
          evidence_status: evidenceStatus,
        },
      );
      return created;
    });
  }
}
