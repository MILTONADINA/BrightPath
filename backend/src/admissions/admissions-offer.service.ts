import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { inForce } from './admissions-effective-window.helper';
import { releaseOfferReservation } from './admissions-capacity-helper';
import { recordAdmissionFact } from './admissions-fact.helper';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import { IssueOfferDto } from './dto/issue-offer.dto';
import {
  isUniqueViolation,
  notFound,
  offerReplayOrConflict,
  OfferView,
  staleBase,
  toView,
} from './admissions-offer-helper';

/**
 * BP-ADMISSION-OFFER-ISSUE-001 (FR-006). Issues a versioned offer from an ADMIT
 * decision under the school's current OFFER_TERMS version. The new version
 * supersedes the current one by compare-and-set, and the application moves
 * DECIDED -> OFFERED, all in one transaction with the audit row. Issuing an
 * offer never creates an enrolment, membership or payment.
 */
@Injectable()
export class AdmissionsOfferService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: AdmissionsSchoolScope,
  ) {}

  async issueOffer(
    tenantId: string,
    decisionId: string,
    dto: IssueOfferDto,
    issuerId: string,
  ): Promise<OfferView> {
    await this.scope.assert(
      tenantId,
      issuerId,
      dto.organization_id,
      'admissions.offer_issue',
      'Decision not found.',
    );
    const leaf = { tenant_id: tenantId, organization_id: dto.organization_id };
    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return offerReplayOrConflict(replay, decisionId, dto);

    const decision = await this.prisma.admission_decisions.findFirst({
      where: { id: decisionId, ...leaf },
      select: { id: true, application_id: true, outcome: true },
    });
    if (!decision) throw notFound();
    if (decision.outcome !== 'ADMIT') {
      throw new DomainException(
        ErrorCode.ADMISSIONS_OFFER_DECISION_NOT_ADMIT,
        'Only an admission decision can carry an offer.',
      );
    }
    const application = await this.prisma.admission_applications.findFirst({
      where: { id: decision.application_id, ...leaf },
      select: { id: true, state: true, version: true },
    });
    if (!application) throw notFound();
    if (application.state !== 'DECIDED' && application.state !== 'OFFERED') {
      throw new DomainException(
        ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
        'The application is not in a state that accepts an offer.',
      );
    }

    const policy = inForce(
      await this.prisma.admission_policy_versions.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: dto.organization_id,
          policy_kind: 'OFFER_TERMS',
        },
        orderBy: { version: 'desc' },
      }),
    );
    if (!policy || !policy.terms_version) {
      throw new DomainException(
        ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED,
        'No approved offer terms are configured for this school.',
      );
    }
    if (policy.terms_version !== dto.terms_version) throw staleBase();
    const expiresAt = new Date(dto.expires_at);
    if (expiresAt.getTime() <= Date.now()) {
      throw new DomainException(
        ErrorCode.ADMISSIONS_OFFER_EXPIRY_INVALID,
        'The offer expiry must be in the future.',
      );
    }

    const current = await this.prisma.admission_offers.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        application_id: application.id,
        offer_state: 'ISSUED',
      },
    });
    const currentVersion = current?.offer_version ?? 0;
    if (dto.base_offer_version !== currentVersion) throw staleBase();

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (current) {
          const superseded = await tx.admission_offers.updateMany({
            where: { id: current.id, ...leaf, offer_state: 'ISSUED' },
            data: { offer_state: 'SUPERSEDED', superseded_at: new Date() },
          });
          if (superseded.count !== 1) throw staleBase();
          await releaseOfferReservation(
            tx,
            this.audit,
            {
              tenantId,
              organizationId: dto.organization_id,
              offerId: current.id,
              actorId: issuerId,
            },
            'RELEASED',
            new Date(),
          );
        }
        const row = await tx.admission_offers.create({
          data: {
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            application_id: application.id,
            decision_id: decisionId,
            policy_version_id: policy.id,
            offer_version: currentVersion + 1,
            terms_version: policy.terms_version ?? dto.terms_version,
            expires_at: expiresAt,
            local_deadline: new Date(dto.local_deadline),
            issued_by: issuerId,
            intent_id: dto.intent_id,
          },
        });
        if (application.state === 'DECIDED') {
          const moved = await tx.admission_applications.updateMany({
            where: {
              id: application.id,
              tenant_id: tenantId,
              organization_id: dto.organization_id,
              state: 'DECIDED',
              version: application.version,
            },
            data: { state: 'OFFERED', version: { increment: 1 } },
          });
          if (moved.count !== 1) {
            throw new DomainException(
              ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
              'The application changed while the offer was being issued.',
            );
          }
        }
        await recordAdmissionFact(
          tx,
          this.audit,
          {
            tenantId,
            userId: issuerId,
            action: 'CREATE',
            resourceType: 'AdmissionOffer',
            resourceId: row.id,
            schoolId: dto.organization_id,
            changes: { offer_version: row.offer_version },
          },
          'ADMISSION_OFFER_ISSUED',
        );
        return toView(row);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return offerReplayOrConflict(winner, decisionId, dto);
        throw staleBase();
      }
      throw error;
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.admission_offers.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }
}
