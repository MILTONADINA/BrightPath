import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { isUniqueViolation } from './admissions-offer-helper';
import {
  offerNotCurrent,
  offerNotFound,
  offerStaleVersion,
  OfferResponseView,
  respondInTx,
  responseReplayOrConflict,
  StoredOfferResponse,
  toResponseView,
} from './admissions-offer-response-helper';
import {
  ADMISSIONS_RESPONDENT_AUTHORITY,
  AdmissionsRespondentAuthorityPort,
} from './admissions-respondent-authority';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import {
  applicationStateConflict,
  isStateConflict,
} from './admissions-withdrawal-helper';
import { AdmissionsRespondOfferDto } from './dto/respond-offer.dto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * BP-OFFER-RESPOND-001 (FR-007). Records the one acceptance, decline or withdrawal
 * of the current ISSUED, unexpired, unsuperseded offer, under current applicant or
 * representative authority only (never staff acting for the applicant). The offer
 * compare-and-set, the capacity outcome, the application transition, the response
 * row and its audit and outbox fact commit in one transaction (respondInTx).
 * Expiry is evaluated on the server clock. Replay with the same intent returns the
 * original response; a lost race to expiry or another response converges on one
 * response state and answers ADMISSIONS.OFFER.NOT_CURRENT with the winning state.
 */
@Injectable()
export class AdmissionsOfferResponseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: AdmissionsSchoolScope,
    @Inject(ADMISSIONS_RESPONDENT_AUTHORITY)
    private readonly authority: AdmissionsRespondentAuthorityPort,
  ) {}

  async respond(
    tenantId: string,
    offerId: string,
    dto: AdmissionsRespondOfferDto,
    principalId: string,
    now: Date = new Date(),
  ): Promise<OfferResponseView> {
    const organizationId = dto.organization_id;
    await this.scope.assert(
      tenantId,
      principalId,
      organizationId,
      'admissions.offer_respond',
      'Offer not found.',
    );
    const offer = await this.readOffer(tenantId, organizationId, offerId);
    if (!offer) throw offerNotFound();
    const authority = await this.authority.resolve(
      tenantId,
      organizationId,
      offer.application_id,
      principalId,
      'BP-OFFER-RESPOND-001',
    );
    // Identity mismatch, an unrelated guardian or payer and staff all land here.
    if (!authority.allowed) throw offerNotFound();

    const replay = await this.findByIntent(tenantId, dto.intent_id);
    if (replay) {
      return responseReplayOrConflict(replay, offerId, dto, principalId);
    }
    const answered = await this.findForOffer(tenantId, organizationId, offerId);
    if (answered) throw offerNotCurrent(answered.response);
    if (offer.offer_state !== 'ISSUED')
      throw offerNotCurrent(offer.offer_state);
    if (offer.offer_version !== dto.offer_version) throw offerStaleVersion();
    if (offer.expires_at.getTime() <= now.getTime()) {
      throw offerNotCurrent('ISSUED_PAST_EXPIRY');
    }

    const application = await this.prisma.admission_applications.findFirst({
      where: {
        id: offer.application_id,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      select: { id: true, state: true, version: true },
    });
    if (!application) throw offerNotFound();
    if (application.state !== 'OFFERED') {
      throw applicationStateConflict(
        'The application is not in a state that accepts an offer response.',
      );
    }

    try {
      const row = await this.prisma.$transaction((tx) =>
        respondInTx(tx, this.audit, {
          tenantId,
          organizationId,
          offerId,
          offerVersion: offer.offer_version,
          applicationId: application.id,
          applicationVersion: application.version,
          principalId,
          basis: authority.basis,
          response: dto.response,
          intentId: dto.intent_id,
          now,
        }),
      );
      return toResponseView(row);
    } catch (error) {
      if (!isUniqueViolation(error) && !isLostRace(error)) throw error;
      return this.converge(
        tenantId,
        organizationId,
        offerId,
        dto,
        principalId,
        error,
      );
    }
  }

  /** After a lost race or lost acknowledgement: the one outcome that persisted. */
  private async converge(
    tenantId: string,
    organizationId: string,
    offerId: string,
    dto: AdmissionsRespondOfferDto,
    principalId: string,
    lost: unknown,
  ): Promise<OfferResponseView> {
    const winner = await this.findByIntent(tenantId, dto.intent_id);
    if (winner) {
      return responseReplayOrConflict(winner, offerId, dto, principalId);
    }
    const answered = await this.findForOffer(tenantId, organizationId, offerId);
    if (answered) throw offerNotCurrent(answered.response);
    const current = await this.readOffer(tenantId, organizationId, offerId);
    if (current?.offer_state === 'ISSUED') throw lost;
    throw offerNotCurrent(current?.offer_state ?? null);
  }

  private readOffer(tenantId: string, organizationId: string, id: string) {
    return this.prisma.admission_offers.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
      select: {
        id: true,
        application_id: true,
        offer_state: true,
        offer_version: true,
        expires_at: true,
      },
    });
  }

  private async findByIntent(
    tenantId: string,
    intentId: string,
  ): Promise<StoredOfferResponse | null> {
    const row = await this.prisma.admission_offer_responses.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    return (row as StoredOfferResponse | null) ?? null;
  }

  private async findForOffer(
    tenantId: string,
    organizationId: string,
    offerId: string,
  ): Promise<StoredOfferResponse | null> {
    const row = await this.prisma.admission_offer_responses.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        offer_id: offerId,
      },
    });
    return (row as StoredOfferResponse | null) ?? null;
  }
}

/** A concurrent expiry, supersession or response won the compare-and-set. */
function isLostRace(error: unknown): boolean {
  return (
    isStateConflict(error) ||
    (error instanceof DomainException &&
      error.code === ErrorCode.ADMISSIONS_OFFER_NOT_CURRENT)
  );
}
