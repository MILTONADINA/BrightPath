import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  ExpiryResult,
  isOfferDue,
  notFound,
  OfferExpiryView,
  policyNotConfigured,
  toExpiryView,
} from './admissions-expiry-helper';

/**
 * BP-APPLICATION-EXPIRE-001 (FR-010). Moves one ISSUED offer to EXPIRED when its
 * expiry and its school-local deadline have both passed, under the school's
 * latest EXPIRY policy version. It is a server-side job with no HTTP route (the
 * feature's API table lists it as a system job). `now` is the server clock the
 * scheduler passes in; no client or device value reaches this method.
 */
@Injectable()
export class AdmissionsExpiryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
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

    const policy = await this.prisma.admission_expiry_policy_versions.findFirst(
      {
        where: { tenant_id: tenantId, organization_id: organizationId },
        orderBy: { version: 'desc' },
      },
    );
    if (!policy) throw policyNotConfigured();

    const timezone = await resolveTenantTimezone(this.prisma, tenantId);
    if (!isOfferDue(offer, timezone, now)) {
      return { offer: toExpiryView(offer), transitioned: false };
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
      await this.audit.logAwait(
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
        { tx },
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
      offer: toExpiryView({
        ...offer,
        offer_state: 'EXPIRED',
        expired_at: now,
      }),
      transitioned: true,
    };
  }
}
