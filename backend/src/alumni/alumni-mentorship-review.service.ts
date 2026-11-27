import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  evaluateMentorshipReview,
  relationshipMayBeCreated,
} from '../common/graph-alumni-directory-mentorship-policy-helper';
import type { AlumniDmScope } from './alumni-dm-scope.service';
import {
  alumniDmAudit,
  isUniqueViolation,
  leafWhere,
} from './alumni-dm-write.helper';
import type { AlumniMentorshipReviewDto } from './dto/alumni-mentorship.dto';

/**
 * FR-005 human safeguarding review. The only path that creates a
 * mentorship_relationships row; the DB trigger independently refuses a
 * relationship without an APPROVED review of the same pair (SC-003).
 */
@Injectable()
export class AlumniMentorshipReviewService {
  constructor(private readonly prisma: PrismaService) {}

  async review(
    scope: AlumniDmScope,
    proposalId: string,
    dto: AlumniMentorshipReviewDto,
  ) {
    const replay = await this.replay(scope, dto.intent_id);
    if (replay) return replay;

    const proposal = await this.prisma.mentorship_proposals.findFirst({
      where: { ...leafWhere(scope), id: proposalId },
    });
    if (!proposal) {
      throw new DomainException(
        ErrorCode.MENTORSHIP_NOT_FOUND,
        'Proposal not found.',
      );
    }
    if (
      proposal.state !== 'PENDING_REVIEW' ||
      proposal.version !== dto.expected_version
    ) {
      throw new DomainException(
        ErrorCode.MENTORSHIP_VERSION_CONFLICT,
        'The proposal changed.',
      );
    }
    const [offer, request] = await Promise.all([
      this.prisma.mentor_offers.findFirst({
        where: { ...leafWhere(scope), id: proposal.offer_id },
      }),
      this.prisma.mentorship_requests.findFirst({
        where: { ...leafWhere(scope), id: proposal.request_id },
      }),
    ]);
    if (!offer || !request) {
      throw new DomainException(
        ErrorCode.MENTORSHIP_NOT_FOUND,
        'Proposal not found.',
      );
    }
    const verdict = evaluateMentorshipReview({
      reviewerId: scope.actorId,
      mentorUserId: offer.mentor_user_id,
      menteeUserId: request.learner_user_id,
      conflict: dto.conflict,
      suitability: dto.suitability,
      disclosure: dto.disclosure,
      consent: dto.consent,
      requested: dto.decision,
    });
    if (!verdict.ok) {
      throw verdict.reason === 'SELF_REVIEW'
        ? new DomainException(
            ErrorCode.MENTORSHIP_SELF_REVIEW,
            'A participant cannot review this proposal.',
          )
        : new DomainException(
            ErrorCode.MENTORSHIP_SAFEGUARDING_BLOCK,
            'Conflict, suitability, disclosure and consent must all pass before approval.',
          );
    }
    const windowStart = new Date();
    const windowEnd = new Date(dto.window_end);
    if (verdict.decision === 'APPROVED' && !(windowEnd > windowStart)) {
      throw new BadRequestException('window_end must be in the future');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const cas = await tx.mentorship_proposals.updateMany({
          where: {
            ...leafWhere(scope),
            id: proposal.id,
            version: dto.expected_version,
            state: 'PENDING_REVIEW',
          },
          data: { state: verdict.decision, version: { increment: 1 } },
        });
        if (cas.count !== 1) {
          throw new DomainException(
            ErrorCode.MENTORSHIP_VERSION_CONFLICT,
            'The proposal changed.',
          );
        }
        const review = await tx.mentorship_reviews.create({
          data: {
            ...leafWhere(scope),
            proposal_id: proposal.id,
            reviewer_id: scope.actorId,
            conflict_result: dto.conflict,
            suitability: dto.suitability,
            disclosure: dto.disclosure,
            consent: dto.consent,
            decision: verdict.decision,
            reason: dto.reason,
            intent_id: dto.intent_id,
          },
        });
        await alumniDmAudit(
          tx,
          scope,
          'mentorship.review.decided',
          'mentorship_review',
          review.id,
          {
            decision: verdict.decision,
          },
        );
        if (
          !relationshipMayBeCreated({
            decision: verdict.decision,
            reviewerId: review.reviewer_id,
          })
        ) {
          return { review, relationship: null };
        }
        const relationship = await tx.mentorship_relationships.create({
          data: {
            ...leafWhere(scope),
            offer_id: offer.id,
            request_id: request.id,
            review_id: review.id,
            mentor_user_id: offer.mentor_user_id,
            mentee_user_id: request.learner_user_id,
            window_start: windowStart,
            window_end: windowEnd,
          },
        });
        await tx.mentorship_requests.updateMany({
          where: { ...leafWhere(scope), id: request.id },
          data: { state: 'MATCHED', version: { increment: 1 } },
        });
        await alumniDmAudit(
          tx,
          scope,
          'mentorship.relationship.created',
          'mentorship_relationship',
          relationship.id,
        );
        return { review, relationship };
      });
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
      const winner = await this.replay(scope, dto.intent_id);
      if (winner) return winner;
      throw new DomainException(
        ErrorCode.MENTORSHIP_VERSION_CONFLICT,
        'The proposal changed.',
      );
    }
  }

  /** Lost-response replay with the same intent_id returns the original decision. */
  private async replay(scope: AlumniDmScope, intentId: string) {
    const review = await this.prisma.mentorship_reviews.findFirst({
      where: { ...leafWhere(scope), intent_id: intentId },
    });
    if (!review) return null;
    const relationship = await this.prisma.mentorship_relationships.findFirst({
      where: { ...leafWhere(scope), review_id: review.id },
    });
    return { review, relationship };
  }
}
