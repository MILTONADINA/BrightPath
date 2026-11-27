import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ALUMNI_FIELD_GRANTS,
  type AlumniFieldGrantPort,
} from './alumni-field-grants.port';
import {
  ALUMNI_MENTORSHIP_IDENTITY,
  type AlumniMentorshipIdentityPort,
} from './alumni-mentorship-identity.port';
import type { AlumniDmScope } from './alumni-dm-scope.service';
import {
  alumniDmAudit,
  leafWhere,
  replayOrCreate,
} from './alumni-dm-write.helper';
import type {
  AlumniMentorshipOfferDto,
  AlumniMentorshipProposalCreateDto,
  AlumniMentorshipRequestDto,
} from './dto/alumni-mentorship.dto';
import {
  createMentorshipProposal,
  listMentorshipProposals,
} from './alumni-mentorship-match.helper';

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
      throw new DomainException(
        ErrorCode.MENTORSHIP_NOT_FOUND,
        'Alumni profile not found.',
      );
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
      () =>
        this.prisma.mentor_offers.findFirst({
          where: { ...leafWhere(scope), intent_id: dto.intent_id },
        }),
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
          await alumniDmAudit(
            tx,
            scope,
            'mentorship.offer.created',
            'mentor_offer',
            offer.id,
          );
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
      () =>
        this.prisma.mentorship_requests.findFirst({
          where: { ...leafWhere(scope), intent_id: dto.intent_id },
        }),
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
          await alumniDmAudit(
            tx,
            scope,
            'mentorship.request.created',
            'mentorship_request',
            request.id,
          );
          return request;
        }),
    );
  }

  /** Explainable factors only (programme/industry/availability); no score column. */
  async createProposal(
    scope: AlumniDmScope,
    dto: AlumniMentorshipProposalCreateDto,
  ) {
    return createMentorshipProposal(this.prisma, scope, dto);
  }

  /** Review queue, oldest first, keyset by (created_at, id), <= 100 rows. */
  async listProposals(scope: AlumniDmScope, limit = 25, after?: string) {
    return listMentorshipProposals(this.prisma, scope, limit, after);
  }
}
