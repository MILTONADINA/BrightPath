import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadResearchProjectInScope } from './university-research-project-scope.helper';
import {
  findLivePanelRow,
  intentConflict,
  isUniqueViolation,
  reviewDenial,
} from './university-research-review.helper';
import {
  correctionDigest,
  correctionView,
  evaluateCorrection,
  pairWithOriginal,
  type ReviewCorrectionView,
} from './university-research-review-correction.helper';
import type {
  CreateReviewCorrectionDto,
  ListReviewCorrectionsQueryDto,
} from './dto/university-research-review-correction.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchReviewCorrectionService - FR-006 / US-77.3. A correction or
 * appeal is a new append-only record that references the panel decision it
 * answers. The decision row is never updated, so the original outcome survives.
 * Authority is a live panel row for the project held by the caller's staff row;
 * a replay of the same intent returns the committed record.
 */
@Injectable()
export class UniversityResearchReviewCorrectionService {
  constructor(private readonly prisma: PrismaService) {}

  async recordCorrection(
    context: UniversityAuthorizationContext,
    projectId: string,
    reviewId: string,
    dto: CreateReviewCorrectionDto,
  ): Promise<{
    correction: ReviewCorrectionView;
    original_decision: string;
    implies_collection: false;
  }> {
    const { tenantId, userId } = context;
    const project = await loadResearchProjectInScope(
      this.prisma,
      tenantId,
      context.organizationScope,
      projectId,
    );
    assertScopeCoversOrganization(
      context.organizationScope,
      project.organizationId,
      'that project school',
    );
    const review = await this.prisma.research_proposal_reviews.findFirst({
      where: {
        id: reviewId,
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
      },
    });
    if (!review) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Review not found',
      );
    }
    const digest = correctionDigest(review.id, dto);
    const committed = await this.prisma.research_review_corrections.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return this.result(correctionView(committed), review.decision);
    }

    const member = await this.prisma.staff.findFirst({
      where: {
        user_id: userId,
        tenant_id: tenantId,
        organization_id: project.organizationId,
        deleted_at: null,
      },
      select: { id: true },
    });
    const panelRow = member
      ? await findLivePanelRow(
          this.prisma,
          tenantId,
          project.organizationId,
          project.id,
          member.id,
        )
      : null;
    const verdict = evaluateCorrection({
      authorityActive: panelRow !== null,
      reasons: dto.reasons,
    });
    if (!verdict.ok) {
      throw reviewDenial(verdict.code, project.proposalVersion);
    }

    try {
      const row = await this.prisma.$transaction(async (tx: Db) => {
        const created = await tx.research_review_corrections.create({
          data: {
            tenant_id: tenantId,
            organization_id: project.organizationId,
            project_id: project.id,
            review_id: review.id,
            kind: dto.kind,
            reasons: dto.reasons,
            actor_id: member!.id,
            intent_id: dto.intent_id,
            intent_digest: digest,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.review.correction_recorded',
            resource_type: 'research_review_correction',
            resource_id: created.id,
            school_id: project.organizationId,
            changes: { kind: dto.kind, review_id: review.id },
            status: 'success',
          },
        });
        return created;
      });
      return this.result(correctionView(row), review.decision);
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  /** Lists corrections and appeals for one review; the original decision is not edited. */
  async listCorrections(
    context: UniversityAuthorizationContext,
    projectId: string,
    reviewId: string,
    query: ListReviewCorrectionsQueryDto,
  ): Promise<{
    items: ReviewCorrectionView[];
    limit: number;
    offset: number;
  }> {
    const project = await loadResearchProjectInScope(
      this.prisma,
      context.tenantId,
      context.organizationScope,
      projectId,
    );
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;
    const rows = await this.prisma.research_review_corrections.findMany({
      where: {
        tenant_id: context.tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        review_id: reviewId,
      },
      orderBy: { created_at: 'asc' },
      skip: offset,
      take: limit,
    });
    return { items: rows.map(correctionView), limit, offset };
  }

  private result(correction: ReviewCorrectionView, originalDecision: string) {
    const paired = pairWithOriginal(originalDecision, correction.kind);
    return {
      correction,
      original_decision: paired.originalDecision,
      implies_collection: false as const,
    };
  }
}
