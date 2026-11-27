import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { feature93Metrics } from '../release/release-operation-metrics.helper';
import type { SaasLifecycleRenewalDto } from './dto/saas-lifecycle.dto';
import { loadSubscriptionById, type Tx } from './saas-lifecycle-store.helper';
import {
  intentReuseConflict,
  intentView,
  termView,
} from './saas-lifecycle-view.helper';

/**
 * Feature 93 renewal convergence (FR-007): a retry, duplicate scheduler or
 * racing transaction resolves to the one committed term and intent.
 */
export function findExistingTerm(
  tx: Tx,
  tenantId: string,
  subscriptionId: string,
  dto: SaasLifecycleRenewalDto,
) {
  return tx.subscription_terms.findFirst({
    where: {
      tenant_id: tenantId,
      subscription_id: subscriptionId,
      OR: [{ intent_id: dto.intent_id }, { term_no: dto.term_no }],
    },
  });
}

type ExistingTerm = NonNullable<Awaited<ReturnType<typeof findExistingTerm>>>;

export async function replayRenewal(
  tx: Tx,
  term: ExistingTerm,
  digest: string,
  intentId: string,
) {
  if (term.request_digest !== digest) {
    if (term.intent_id === intentId) throw intentReuseConflict();
    throw new DomainException(
      ErrorCode.SUBSCRIPTION_TERM_EXISTS,
      'This term already exists.',
      { term_no: term.term_no },
    );
  }
  const intent = await tx.collection_intents.findFirst({
    where: { tenant_id: term.tenant_id, term_id: term.id },
  });
  if (!intent) throw intentReuseConflict();
  feature93Metrics.renewal_duplicate_converged_total += 1;
  return {
    term: termView(term),
    collection_intent: intentView(intent),
    converged: true,
  };
}

export async function convergeRenewal(
  tx: Tx,
  subscriptionId: string,
  dto: SaasLifecycleRenewalDto,
  digest: string,
) {
  const sub = await loadSubscriptionById(tx, subscriptionId);
  const existing = await findExistingTerm(tx, sub.tenant_id, sub.id, dto);
  if (!existing) throw intentReuseConflict();
  return replayRenewal(tx, existing, digest, dto.intent_id);
}
