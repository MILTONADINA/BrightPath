import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import { inForce } from './admissions-effective-window.helper';
import { recordAdmissionFact } from './admissions-fact.helper';
import { releaseOfferReservation } from './admissions-capacity-helper';
import {
  ExpiryResult,
  isOfferDue,
  notFound,
  policyNotConfigured,
  expiredView,
  toExpiryView,
} from './admissions-expiry-helper';
import {
  ADMISSIONS_ACCOMMODATION_STATE,
  AccommodationStatePort,
  ExpiryHold,
} from './admissions-expiry-hold';

/**
 * BP-APPLICATION-EXPIRE-001 (FR-010). Moves one ISSUED offer to EXPIRED when its
 * expiry and its school-local deadline have both passed, under the school's
 * latest EXPIRY policy version. A pending appeal or an accommodation state that is
 * not CLEAR holds the offer (fail closed). `now` is the server clock; no client or
 * device value reaches this service. The scheduled sweep runs it under the system
 * principal (userId null in audit).
 */
@Injectable()
export class AdmissionsExpiryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ADMISSIONS_ACCOMMODATION_STATE)
    private readonly accommodation: AccommodationStatePort,
  ) {}

  async evaluateOfferExpiry(
    tenantId: string,
    organizationId: string,
    offerId: string,
    now: Date = new Date(),
  ): Promise<ExpiryResult> {
    const offer = await this.prisma.admission_offers.findFirst({
      where: {
        id: offerId,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
    });
    if (!offer) throw notFound();
    if (offer.offer_state !== 'ISSUED') {
      return { offer: toExpiryView(offer), transitioned: false };
    }

    const policy = inForce(
      await this.prisma.admission_expiry_policy_versions.findFirst({
        where: { tenant_id: tenantId, organization_id: organizationId },
        orderBy: { version: 'desc' },
      }),
      now,
    );
    if (!policy) throw policyNotConfigured();

    const timezone = await resolveTenantTimezone(this.prisma, tenantId);
    if (!isOfferDue(offer, timezone, now)) {
      return { offer: toExpiryView(offer), transitioned: false };
    }
    const held = await this.holdFor(
      tenantId,
      organizationId,
      offer.application_id,
    );
    if (held !== null) {
      return { offer: toExpiryView(offer), transitioned: false, held_by: held };
    }

    const expired = await this.prisma.$transaction(async (tx) => {
      const moved = await tx.admission_offers.updateMany({
        where: {
          id: offer.id,
          tenant_id: tenantId,
          organization_id: organizationId,
          offer_state: 'ISSUED',
        },
        data: { offer_state: 'EXPIRED', expired_at: now },
      });
      if (moved.count !== 1) return null;
      await releaseOfferReservation(
        tx,
        this.audit,
        { tenantId, organizationId, offerId: offer.id, actorId: null },
        'EXPIRED',
        now,
      );
      await recordAdmissionFact(
        tx,
        this.audit,
        {
          tenantId,
          userId: null,
          action: 'UPDATE',
          resourceType: 'AdmissionOffer',
          resourceId: offer.id,
          schoolId: organizationId,
          changes: {
            offer_state: 'EXPIRED',
            deadline_policy_version: policy.version,
            deadline_policy_ref: policy.deadline_policy_ref,
          },
        },
        'ADMISSION_OFFER_EXPIRED',
      );
      return offer.id;
    });

    if (expired === null) {
      const current = await this.prisma.admission_offers.findFirst({
        where: {
          id: offer.id,
          tenant_id: tenantId,
          organization_id: organizationId,
        },
      });
      if (!current) throw notFound();
      return { offer: toExpiryView(current), transitioned: false };
    }
    return {
      offer: expiredView(offer, now),
      transitioned: true,
    };
  }

  /**
   * Scheduled sweep (BP-APPLICATION-EXPIRE-001). Examines at most `limit` ISSUED
   * offers whose absolute expiry has passed, across tenants, oldest first. Each is
   * evaluated through evaluateOfferExpiry, so the tenant and school predicates, the
   * holds and the compare-and-set apply to every offer. A school with no published
   * policy expires nothing, and the sweep continues.
   */
  async sweepDueOffers(
    now: Date = new Date(),
    limit = 100,
  ): Promise<{ examined: number; expired: number }> {
    const due = await this.prisma.admission_offers.findMany({
      where: { offer_state: 'ISSUED', expires_at: { lte: now } },
      select: { id: true, tenant_id: true, organization_id: true },
      orderBy: { expires_at: 'asc' },
      take: Math.min(limit, 100),
    });
    let expired = 0;
    for (const offer of due) {
      try {
        const result = await this.evaluateOfferExpiry(
          offer.tenant_id,
          offer.organization_id,
          offer.id,
          now,
        );
        if (result.transitioned) expired += 1;
      } catch (error) {
        if (
          error instanceof DomainException &&
          error.code === ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED
        ) {
          continue;
        }
        throw error;
      }
    }
    return { examined: due.length, expired };
  }

  /** The holds that keep a due offer ISSUED. Null means no hold applies. */
  private async holdFor(
    tenantId: string,
    organizationId: string,
    applicationId: string,
  ): Promise<ExpiryHold | null> {
    const pending = await this.prisma.admission_appeals.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        application_id: applicationId,
        appeal_state: 'PENDING',
      },
      select: { id: true },
    });
    if (pending) return 'PENDING_APPEAL';
    const state = await this.accommodation.evaluate(
      tenantId,
      organizationId,
      applicationId,
    );
    return state === 'CLEAR' ? null : 'ACCOMMODATION_NOT_CLEAR';
  }
}
