import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  evaluateRenewalRequest,
  semanticDigest,
} from '../../common/graph-workflow-account-release-recovery-policy-helper';
import type { SaasLifecycleRenewalDto } from './dto/saas-lifecycle.dto';
import {
  advanceSubscription,
  dbNow,
  loadSubscriptionById,
  recordTransition,
  SERIALIZABLE,
  type LifecycleActor,
  type Tx,
} from './saas-lifecycle-store.helper';
import {
  intentView,
  isUniqueViolation,
  termView,
  transitionRefused,
} from './saas-lifecycle-view.helper';
import {
  convergeRenewal,
  findExistingTerm,
  replayRenewal,
} from './saas-renewal-replay.helper';
import { schoolChainEnd } from './saas-renewal-chain.helper';

/**
 * Feature 93 renewal (US-93.4, FR-007, FR-008).
 *
 * Creates exactly one explicit term and one collection intent keyed by
 * (subscription, term_no) and intent_id. Concurrent schedulers, retries and
 * duplicate requests converge on the same pair. Creating the pair never
 * renews service: the term becomes the service period only when its intent is
 * reconciled as settled with evidence (SaasCollectionService). The term's
 * plan/price version is written once and never updated.
 *
 * `schoolId` is stated by school billing only (PBR-3): contiguity is then
 * judged on that school's own chain, and the term is that school's.
 */
@Injectable()
export class SaasRenewalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async renew(
    subscriptionId: string,
    dto: SaasLifecycleRenewalDto,
    actor: LifecycleActor,
    schoolId?: string,
  ) {
    // The digest names the term, not the caller: two schedulers with their own
    // intent ids converge on one term; one intent id with a new body conflicts.
    const { intent_id: _intent, base_version: _version, ...term } = dto;
    // Two schools never converge on one term.
    const digest = semanticDigest({ subscriptionId, schoolId, ...term });
    try {
      return await this.prisma.$transaction(
        (tx) =>
          this.renewInTx(tx, subscriptionId, dto, digest, actor, schoolId),
        SERIALIZABLE,
      );
    } catch (error) {
      // A concurrent scheduler won the unique (subscription, term_no) or
      // (tenant, intent_id) race: converge on the committed pair.
      if (!isUniqueViolation(error)) throw error;
      return this.prisma.$transaction((tx) =>
        convergeRenewal(tx, subscriptionId, dto, digest),
      );
    }
  }

  private async renewInTx(
    tx: Tx,
    subscriptionId: string,
    dto: SaasLifecycleRenewalDto,
    digest: string,
    actor: LifecycleActor,
    schoolId?: string,
  ) {
    const sub = await loadSubscriptionById(tx, subscriptionId);
    const existing = await findExistingTerm(tx, sub.tenant_id, sub.id, dto);
    if (existing) return replayRenewal(tx, existing, digest, dto.intent_id);

    const previous = await tx.subscription_terms.findFirst({
      where: { tenant_id: sub.tenant_id, subscription_id: sub.id },
      orderBy: { term_no: 'desc' },
      select: { term_no: true, ends_at: true },
    });
    const expectedNo = (previous?.term_no ?? 0) + 1;
    if (dto.term_no !== expectedNo) {
      throw new DomainException(
        ErrorCode.SUBSCRIPTION_TERM_EXISTS,
        'Term number is not the next term.',
        {
          expected_term_no: expectedNo,
        },
      );
    }
    const startsAt = new Date(dto.starts_at);
    const endsAt = new Date(dto.ends_at);
    const refusals = evaluateRenewalRequest({
      status: sub.status,
      cancelAtPeriodEnd: sub.cancel_at_period_end === true,
      previousEnd: schoolId
        ? await schoolChainEnd(tx, sub, schoolId)
        : (previous?.ends_at ?? sub.current_period_end),
      startsAt,
      endsAt,
      amount: dto.amount,
    });
    if (refusals.length) throw transitionRefused(refusals);

    const now = await dbNow(tx);
    // Serializes renew against cancel on the subscription version.
    const toVersion = await advanceSubscription(
      tx,
      sub,
      dto.base_version,
      {},
      now,
    );
    const term = await tx.subscription_terms.create({
      data: {
        tenant_id: sub.tenant_id,
        subscription_id: sub.id,
        term_no: dto.term_no,
        starts_at: startsAt,
        ends_at: endsAt,
        plan_version_id: dto.plan_version_id,
        price_version_id: dto.price_version_id,
        currency: dto.currency,
        amount: new Prisma.Decimal(dto.amount),
        status: 'pending_collection',
        source: 'renewal',
        intent_id: dto.intent_id,
        request_digest: digest,
        created_by: actor.userId,
      },
    });
    const intent = await tx.collection_intents.create({
      data: {
        tenant_id: sub.tenant_id,
        subscription_id: sub.id,
        term_id: term.id,
        amount: term.amount,
        currency: term.currency,
        method: dto.method,
        status: 'pending',
        effect_id: randomUUID(),
      },
    });
    await recordTransition(tx, this.audit, sub, actor, {
      transition: 'renewal_requested',
      fromStatus: sub.status,
      toStatus: sub.status,
      fromVersion: dto.base_version,
      toVersion,
      intentId: dto.intent_id,
    });
    return {
      term: termView(term),
      collection_intent: intentView(intent),
      converged: false,
    };
  }
}
