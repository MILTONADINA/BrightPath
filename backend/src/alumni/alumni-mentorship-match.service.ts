import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { explainableFactors } from '../common/graph-alumni-directory-mentorship-policy-helper';
import { ALUMNI_FIELD_GRANTS, type AlumniFieldGrantPort } from './alumni-field-grants.port';
import {
  ALUMNI_MENTORSHIP_IDENTITY,
  type AlumniMentorshipIdentityPort,
} from './alumni-mentorship-identity.port';
import type { AlumniDmScope } from './alumni-dm-scope.service';
import { alumniDmAudit, leafWhere, replayOrCreate } from './alumni-dm-write.helper';
import type {
  AlumniMentorshipOfferDto,
  AlumniMentorshipProposalCreateDto,
  AlumniMentorshipRequestDto,
} from './dto/alumni-mentorship.dto';

const MAX_PAGE = 100;

/**
 * FR-005 opt-in, request and explainable proposal. A proposal is a review
 * queue item only: nothing here creates a relationship (SC-003).
 */
@Injectable()
export class AlumniMentorshipMatchService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ALUMNI_FIELD_GRANTS) private readonly grants: AlumniFieldGrantPort,
    @Inject(ALUMNI_MENTORSHIP_IDENTITY)
    private readonly identity: AlumniMentorshipIdentityPort,
  ) {}

  async createOffer(scope: AlumniDmScope, dto: AlumniMentorshipOfferDto) {
    const at = new Date();
    const alumniId = await this.identity.boundAlumniId(
      scope.tenantId,
      scope.organizationId,
      scope.actorId,
    );
    if (!alumniId) {
      throw new DomainException(ErrorCode.MENTORSHIP_NOT_FOUND, 'Alumni profile not found.');
    }
    const grantRef = await this.grants.currentPurposeGrant(
      scope.tenantId,
      scope.organizationId,
      alumniId,
      'MENTORSHIP',
      at,
    );
    if (!grantRef) {
      throw new DomainException(
        ErrorCode.MENTORSHIP_PURPOSE_GRANT_MISSING,
        'A current mentorship purpose grant is required.',
      );
    }
    return replayOrCreate(
      () => this.prisma.mentor_offers.findFirst({ where: { ...leafWhere(scope), intent_id: dto.intent_id } }),
      () =>
        this.prisma.$transaction(async (tx) => {
          const offer = await tx.mentor_offers.create({
            data: {
              ...leafWhere(scope),
              alumni_id: alumniId,
              mentor_user_id: scope.actorId,
              expertise: dto.expertise,
              programme: dto.programme ?? null,
              industry: dto.industry ?? null,
              availability: dto.availability,
              purpose_grant_ref: grantRef,
              intent_id: dto.intent_id,
            },
          });
          await alumniDmAudit(tx, scope, 'mentorship.offer.created', 'mentor_offer', offer.id);
          return offer;
        }),
    );
  }

  /** Disabled by O-45-3 through the identity port; fails closed on eligibility. */
  async createRequest(scope: AlumniDmScope, dto: AlumniMentorshipRequestDto) {
    const eligibility = await this.identity.learnerEligibility(
      scope.tenantId,
      scope.organizationId,
      scope.actorId,
      new Date(),
    );
    if (!eligibility) {
      throw new DomainException(
        ErrorCode.MENTORSHIP_LEARNER_INELIGIBLE,
        'The learner is not eligible for mentorship.',
      );
    }
    return replayOrCreate(
      () => this.prisma.mentorship_requests.findFirst({ where: { ...leafWhere(scope), intent_id: dto.intent_id } }),
      () =>
        this.prisma.$transaction(async (tx) => {
          const request = await tx.mentorship_requests.create({
            data: {
              ...leafWhere(scope),
              learner_id: eligibility.learnerId,
              learner_user_id: scope.actorId,
              programme: dto.programme ?? null,
              industry: dto.industry ?? null,
              eligibility_basis: eligibility.basis,
              guardian_consent_id: eligibility.guardianConsentId,
              intent_id: dto.intent_id,
            },
          });
          await alumniDmAudit(tx, scope, 'mentorship.request.created', 'mentorship_request', request.id);
          return request;
        }),
    );
  }

  /** Explainable factors only (programme/industry/availability); no score column. */
  async createProposal(scope: AlumniDmScope, dto: AlumniMentorshipProposalCreateDto) {
    const [request, offer] = await Promise.all([
      this.prisma.mentorship_requests.findFirst({
        where: { ...leafWhere(scope), id: dto.request_id, state: 'OPEN' },
      }),
      this.prisma.mentor_offers.findFirst({
        where: { ...leafWhere(scope), id: dto.offer_id, state: 'ACTIVE' },
      }),
    ]);
    if (!request || !offer) {
      throw new DomainException(ErrorCode.MENTORSHIP_NOT_FOUND, 'Request or offer not found.');
    }
    const factors = explainableFactors(offer, request);
    return replayOrCreate(
      () =>
        this.prisma.mentorship_proposals.findFirst({
          where: { ...leafWhere(scope), request_id: request.id, offer_id: offer.id },
        }),
      () =>
        this.prisma.$transaction(async (tx) => {
          const proposal = await tx.mentorship_proposals.create({
            data: { ...leafWhere(scope), request_id: request.id, offer_id: offer.id, factors },
          });
          await alumniDmAudit(tx, scope, 'mentorship.proposal.created', 'mentorship_proposal', proposal.id);
          return proposal;
        }),
    );
  }

  /** Review queue, oldest first, keyset by (created_at, id), <= 100 rows. */
  async listProposals(scope: AlumniDmScope, limit = 25, after?: string) {
    const take = Math.min(Math.max(limit, 1), MAX_PAGE);
    const cursor = after
      ? await this.prisma.mentorship_proposals.findFirst({
          where: { ...leafWhere(scope), id: after },
          select: { id: true, created_at: true },
        })
      : null;
    // A participant never sees their own proposal in the review queue.
    const [ownOffers, ownRequests] = await Promise.all([
      this.prisma.mentor_offers.findMany({
        where: { ...leafWhere(scope), mentor_user_id: scope.actorId },
        select: { id: true },
        take: MAX_PAGE,
      }),
      this.prisma.mentorship_requests.findMany({
        where: { ...leafWhere(scope), learner_user_id: scope.actorId },
        select: { id: true },
        take: MAX_PAGE,
      }),
    ]);
    const rows = await this.prisma.mentorship_proposals.findMany({
      where: {
        ...leafWhere(scope),
        state: 'PENDING_REVIEW',
        offer_id: { notIn: ownOffers.map((o) => o.id) },
        request_id: { notIn: ownRequests.map((r) => r.id) },
        ...(cursor
          ? {
              OR: [
                { created_at: { gt: cursor.created_at } },
                { created_at: cursor.created_at, id: { gt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: take + 1,
    });
    const data = rows.slice(0, take);
    const last = data[data.length - 1];
    return { data, nextCursor: rows.length > take && last ? last.id : null };
  }
}
