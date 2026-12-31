import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TenancyLifecycleActivateDto } from './dto/commercial-offer.dto';
import {
  COLLECTION_EVIDENCE,
  type CollectionEvidencePort,
} from './collection-evidence.port';
import { requireOfferAsTerms } from './offer-verdict.helper';
import { lockTenantRow } from './tenant-restriction.helper';
import {
  activatePendingSubscription,
  replayWithSubscription,
  requireEntitlementEnd,
  setTenantSubscriptionFromTerms,
  subscriptionFact,
} from './subscription-entitlement.helper';
import {
  lifecycleRequestDigest,
  replayOrRefuse,
  writeLifecycleAudit,
} from './tenancy-lifecycle-intent.helper';

export type CollectionCallback = {
  tenant_id: string;
  merchant_ref: string;
  effect_id: string;
  outcome: 'conclusive_paid' | 'refused';
};

/**
 * BP-SAAS-ACTIVATE-001 (feature 36 FR-006, FR-007). Terms activate only from
 * an approved offer presented unaltered, and a charged offer additionally needs
 * conclusive collection evidence. Indeterminate evidence records the terms as
 * pending_evidence (one effect_id) so a late callback reconciles exactly that
 * row; a replay, a wrong merchant or a wrong tenant never creates a second one.
 *
 * OWNER_DECISIONS_2026-10-07.md:2541 (J-G1): accepted (active) terms create or
 * set the tenant_subscription row SubscriptionGuard reads, with the offer's
 * entitlement end, in the same transaction as the terms and the audit fact.
 */
@Injectable()
export class SubscriptionActivationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COLLECTION_EVIDENCE)
    private readonly evidence: CollectionEvidencePort,
  ) {}

  async activate(
    tenantId: string,
    actorUserId: string,
    dto: TenancyLifecycleActivateDto,
    now = new Date(),
  ) {
    const { intent_id, ...request } = dto;
    const digest = lifecycleRequestDigest('SAAS_ACTIVATE', {
      tenant_id: tenantId,
      ...request,
    });
    return this.prisma.$transaction(async (tx) => {
      await lockTenantRow(tx, tenantId);
      const replay = replayOrRefuse(
        await tx.tenant_subscription_terms.findUnique({
          where: { tenant_id_intent_id: { tenant_id: tenantId, intent_id } },
        }),
        digest,
      );
      if (replay) return replayWithSubscription(tx, tenantId, replay);

      const offer = await requireOfferAsTerms(tx, tenantId, dto, now);
      const endsAt = requireEntitlementEnd(offer, now);
      const current = await tx.tenant_subscription_terms.findFirst({
        where: {
          tenant_id: tenantId,
          state: { in: ['active', 'pending_evidence'] },
        },
        select: { id: true, state: true },
      });
      if (current) {
        throw new DomainException(
          ErrorCode.SAAS_TERMS_ALREADY_ACTIVE,
          'This tenant already has active or pending terms',
          { terms_id: current.id, state: current.state },
        );
      }
      const charged = offer.price_amount !== null && offer.price_amount.gt(0);
      let state: 'active' | 'pending_evidence' = 'active';
      if (charged) {
        if (!dto.evidence_ref) {
          throw new DomainException(
            ErrorCode.ACTIVATION_EVIDENCE_REQUIRED,
            'A charged offer needs a collection evidence reference',
          );
        }
        const outcome = await this.evidence.verify({
          tenantId,
          evidenceRef: dto.evidence_ref,
          amount: offer.price_amount!.toString(),
          currency: offer.currency,
        });
        if (outcome === 'refused') {
          throw new DomainException(
            ErrorCode.ACTIVATION_EVIDENCE_REQUIRED,
            'Collection evidence was refused',
          );
        }
        state = outcome === 'conclusive_paid' ? 'active' : 'pending_evidence';
      }
      const terms = await tx.tenant_subscription_terms.create({
        data: {
          tenant_id: tenantId,
          offer_id: offer.id,
          offer_version: offer.version,
          state,
          evidence_ref: dto.evidence_ref ?? null,
          effect_id: randomUUID(),
          intent_id,
          request_digest: digest,
          activated_by: actorUserId,
          activated_at: state === 'active' ? now : null,
        },
      });
      const sub =
        state === 'active'
          ? await setTenantSubscriptionFromTerms(
              tx,
              tenantId,
              endsAt,
              now,
              offer.plan_code,
            )
          : null;
      await writeLifecycleAudit(tx, {
        tenantId,
        actorUserId,
        action:
          state === 'active'
            ? 'SAAS_ACTIVATE'
            : 'SAAS_ACTIVATE_PENDING_EVIDENCE',
        resourceType: 'tenant_subscription_terms',
        resourceId: terms.id,
        changes: {
          offer_id: offer.id,
          offer_version: offer.version,
          state,
          subscription: subscriptionFact(sub),
        },
      });
      return { ...terms, subscription: sub?.view ?? null };
    });
  }

  /**
   * FR-007 late/duplicate callback: only the expected merchant, the matching
   * tenant and the prior effect_id of a pending row can settle it, once.
   */
  async reconcileCallback(
    cb: CollectionCallback,
    now = new Date(),
  ): Promise<'activated' | 'refused' | 'ignored'> {
    const merchant = this.evidence.expectedMerchantRef();
    if (merchant === null || cb.merchant_ref !== merchant) return 'ignored';
    const next = cb.outcome === 'conclusive_paid' ? 'active' : 'refused';
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.tenant_subscription_terms.findFirst({
        where: {
          tenant_id: cb.tenant_id,
          effect_id: cb.effect_id,
          state: 'pending_evidence',
        },
        select: { id: true, offer_id: true },
      });
      if (!row) return 'ignored' as const;
      await lockTenantRow(tx, cb.tenant_id);
      const won = await tx.tenant_subscription_terms.updateMany({
        where: {
          id: row.id,
          tenant_id: cb.tenant_id,
          state: 'pending_evidence',
        },
        data: { state: next, activated_at: next === 'active' ? now : null },
      });
      if (won.count !== 1) return 'ignored' as const;
      const sub =
        next === 'active'
          ? await activatePendingSubscription(tx, cb.tenant_id, row, now)
          : null;
      await writeLifecycleAudit(tx, {
        tenantId: cb.tenant_id,
        actorUserId: null,
        action:
          next === 'active'
            ? 'SAAS_ACTIVATE_RECONCILED'
            : 'SAAS_ACTIVATE_REFUSED',
        resourceType: 'tenant_subscription_terms',
        resourceId: row.id,
        changes: { state: next, subscription: subscriptionFact(sub) },
      });
      return next === 'active' ? ('activated' as const) : ('refused' as const);
    });
  }
}
