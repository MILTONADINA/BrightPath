import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { Inject, Injectable } from '@nestjs/common';
import type { tenant_trials } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TenancyLifecyclePresentOfferDto } from './dto/commercial-offer.dto';
import { requireOfferAsTerms } from './offer-verdict.helper';
import { lockTenantRow } from './tenant-restriction.helper';
import {
  lifecycleRequestDigest,
  replayOrRefuse,
  writeLifecycleAudit,
} from './tenancy-lifecycle-intent.helper';

const DAY_MS = 24 * 60 * 60 * 1000;

export type TrialState = 'active' | 'expired' | 'cancelled';

/**
 * Trial state from the stored window and the server clock only. Expiry never
 * converts (conversion 'none' is the only approved term) and nothing extends
 * ends_at: a client clock, a replay or a cancellation cannot move it.
 */
export function trialStateAt(
  trial: Pick<tenant_trials, 'state' | 'ends_at'>,
  now: Date,
): TrialState {
  if (trial.state === 'cancelled') return 'cancelled';
  return now.getTime() < trial.ends_at.getTime() ? 'active' : 'expired';
}

/**
 * BP-SAAS-TRIAL-001 (feature 36 FR-011, FR-012). A trial starts only from an
 * approved offer's own trial terms, by an operator; one trial per tenant ever
 * (prior eligibility), a replayed start returns the same trial, and the window
 * is computed from the server commit time, never from a client value.
 */
@Injectable()
export class TenantTrialService {
  constructor(
    @Inject(AuthoritySourceResolver)
    private readonly authority: Pick<
      AuthoritySourceResolver,
      'requireOperatorAtEffect'
    >,
    private readonly prisma: PrismaService,
  ) {}

  async start(
    tenantId: string,
    actorUserId: string,
    dto: TenancyLifecyclePresentOfferDto,
    now = new Date(),
  ) {
    const { intent_id, ...request } = dto;
    const digest = lifecycleRequestDigest('SAAS_TRIAL_START', {
      tenant_id: tenantId,
      ...request,
    });
    return this.prisma.$transaction(async (tx) => {
      await lockTenantRow(tx, tenantId);
      await this.authority.requireOperatorAtEffect(
        tx,
        actorUserId,
        'saas.trial.start',
      );
      const existing = await tx.tenant_trials.findUnique({
        where: { tenant_id: tenantId },
      });
      if (existing && existing.intent_id === intent_id) {
        return replayOrRefuse(existing, digest)!;
      }
      if (existing) {
        throw new DomainException(
          ErrorCode.TRIAL_NOT_ELIGIBLE,
          'This tenant has already had a trial',
          { state: trialStateAt(existing, now) },
        );
      }
      const offer = await requireOfferAsTerms(tx, tenantId, dto, now);
      if (!offer.trial_days || offer.trial_conversion === null) {
        throw new DomainException(
          ErrorCode.OFFER_UNAVAILABLE,
          'The approved offer carries no trial terms',
          { reason: 'no_trial_terms' },
        );
      }
      const trial = await tx.tenant_trials.create({
        data: {
          tenant_id: tenantId,
          offer_id: offer.id,
          offer_version: offer.version,
          starts_at: now,
          ends_at: new Date(now.getTime() + offer.trial_days * DAY_MS),
          conversion: offer.trial_conversion,
          state: 'active',
          intent_id,
          request_digest: digest,
          started_by: actorUserId,
        },
      });
      await writeLifecycleAudit(tx, {
        tenantId,
        actorUserId,
        action: 'SAAS_TRIAL_START',
        resourceType: 'tenant_trial',
        resourceId: trial.id,
        changes: { offer_id: offer.id, offer_version: offer.version },
      });
      return trial;
    });
  }
}
