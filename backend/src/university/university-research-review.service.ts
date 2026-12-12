import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadResearchProjectInScope } from './university-research-project-scope.helper';
import {
  evaluatePanelDecision,
  feedbackForAudience,
  type FeedbackAudience,
} from './research-review.helper';
import type { CreateResearchReviewDto } from './dto/university-research-review.dto';
import {
  findLivePanelRow,
  intentConflict,
  isUniqueViolation,
  reviewDenial,
  reviewDigest,
  reviewView,
  type ResearchReviewView,
} from './university-research-review.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchReviewService - FR-005 / FR-006 / US-77.3. A panel member
 * records a decision on one exact proposal version. Authority is a live
 * research_panel_members row for the project, held by the staff row linked to
 * the caller; role rank grants nothing. The decision is the pure verdict of
 * evaluatePanelDecision, written with its audit entry in one transaction and
 * keyed by intent_id so a replay returns the committed decision.
 */
@Injectable()
export class UniversityResearchReviewService {
  private readonly logger = new Logger(UniversityResearchReviewService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createReview(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: CreateResearchReviewDto,
  ): Promise<ResearchReviewView> {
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
    const digest = reviewDigest(project.id, dto);
    const committed = await this.prisma.research_proposal_reviews.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return reviewView(committed);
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

    const verdict = evaluatePanelDecision({
      decision: dto.decision,
      projectId: project.id,
      examinedVersion: dto.examined_version,
      currentVersion: project.proposalVersion,
      panelMemberId: member?.id ?? '',
      panelAuthorityActive: panelRow !== null,
      panelAuthorityProjectId: panelRow ? project.id : '',
      reasons: dto.reasons ?? [],
      declaredConflictPersonIds: dto.declared_conflict_person_ids ?? [],
      // Detected relationships need the relationship graph (not in this slice);
      // declared conflicts are enforced. See open_questions.
      detectedRelatedPersonIds: [],
      studentId: project.studentId,
      supervisorId: project.supervisorId,
    });
    if (!verdict.ok) {
      this.logger.warn(`research review denied: ${verdict.code}`);
      throw reviewDenial(verdict.code, project.proposalVersion);
    }

    try {
      const row = await this.prisma.$transaction(async (tx: Db) => {
        const created = await tx.research_proposal_reviews.create({
          data: {
            tenant_id: tenantId,
            organization_id: project.organizationId,
            project_id: project.id,
            examined_version: dto.examined_version,
            decision: dto.decision,
            reasons: dto.reasons ?? [],
            feedback_audiences: dto.feedback_audiences ?? [],
            appeal_state: verdict.appealState,
            internal_notes: dto.internal_notes ?? null,
            panel_member_id: member!.id,
            intent_id: dto.intent_id,
            intent_digest: digest,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.review.decided',
            resource_type: 'research_proposal_review',
            resource_id: created.id,
            school_id: project.organizationId,
            changes: {
              decision: dto.decision,
              examined_version: dto.examined_version,
              appeal_state: verdict.appealState,
            },
            status: 'success',
          },
        });
        return created;
      });
      return reviewView(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  /**
   * Reasons for one named audience. An audience the decision did not name is
   * denied; internal notes are never part of this read.
   */
  async feedbackFor(
    context: UniversityAuthorizationContext,
    projectId: string,
    reviewId: string,
    audience: FeedbackAudience,
  ) {
    const project = await loadResearchProjectInScope(
      this.prisma,
      context.tenantId,
      context.organizationScope,
      projectId,
    );
    const review = await this.prisma.research_proposal_reviews.findFirst({
      where: {
        id: reviewId,
        tenant_id: context.tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
      },
    });
    if (!review)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Review not found',
      );
    const feedback = feedbackForAudience(
      review.feedback_audiences as FeedbackAudience[],
      audience,
      { reasons: review.reasons, internalNotes: '' },
    );
    if (feedback === null)
      throw new DomainException(
        ErrorCode.RESEARCH_AUTHORITY_MISSING,
        'Feedback was not released to this audience',
        { pendingDecision: 'feedback audience grant' },
      );
    return {
      review: reviewView(review),
      audience,
      reasons: feedback.reasons,
      appeal_state: review.appeal_state,
    };
  }
}
