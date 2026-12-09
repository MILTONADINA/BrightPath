import type { PrismaService } from '../../prisma/prisma.service';
import {
  dispatchThroughAdapter,
  type SmsProviderAdapter,
} from '../sms/sms-provider-adapter';
import { parseProviderCost } from '../cross-cutting/comm-channel-cost.helper';
import type { ClaimedOutboxRow } from './comm-outbox-recheck.helper';
import {
  FAIL_PROVIDER_REFUSED,
  INDETERMINATE_UNKNOWN,
  INDETERMINATE_UNRECORDED,
  OUTBOX_ACCEPTED,
  OUTBOX_DISPATCHING,
  OUTBOX_FAILED,
  OUTBOX_INDETERMINATE,
} from './comm-outbox-rules.helper';
import { finishOutboxRow } from './comm-outbox-transition.helper';

export type OutboxEffectOutcome =
  'accepted' | 'failed' | 'indeterminate' | 'lostLease';

type EffectClient = Pick<
  PrismaService,
  '$transaction' | 'communication_provider_acceptances'
>;

/**
 * features/feature-09 FR-013 + FR-023. The one provider operation for one recipient
 * and channel, after the effect marker. Its outcome is exactly what the provider and
 * the store prove:
 * - a thrown call, a connection loss or a malformed response may have had an effect:
 *   the row becomes indeterminate and keeps its reservation; only an authenticated
 *   provider status (provider-callback) can resolve it, never a resend
 * - an accepted response whose evidence could not be committed is indeterminate too
 * - an accepted, recorded response is 'accepted', which is provider acceptance only:
 *   it is never delivery and never a read
 * - an explicit refusal is 'failed' and releases the reservation
 * Cost is recorded as exact minor units with currency (FR-026 AC-006) or null when the
 * provider's report is not exact; it is never rounded or guessed.
 */
export async function runOutboxEffect(
  prisma: EffectClient,
  adapter: SmsProviderAdapter,
  row: ClaimedOutboxRow,
  phone: string,
  generation: number,
  body: string,
): Promise<OutboxEffectOutcome> {
  const dispatching = { state: OUTBOX_DISPATCHING, generation };
  const finish = (to: Parameters<typeof finishOutboxRow>[3]) =>
    finishOutboxRow(prisma, row, dispatching, to, new Date());

  let outcome: Awaited<ReturnType<typeof dispatchThroughAdapter>>;
  try {
    outcome = await dispatchThroughAdapter(prisma, adapter, {
      tenantId: row.tenant_id,
      phone,
      message: body,
    });
  } catch {
    const kept = await finish({
      state: OUTBOX_INDETERMINATE,
      reason: INDETERMINATE_UNKNOWN,
      releases: false,
    });
    return kept ? 'indeterminate' : 'lostLease';
  }
  if (
    !outcome ||
    typeof outcome.accepted !== 'boolean' ||
    (outcome.accepted && typeof outcome.providerReference !== 'string')
  ) {
    // A malformed response proves nothing either way (BP-BLUEPRINT-0320-R03).
    const kept = await finish({
      state: OUTBOX_INDETERMINATE,
      reason: INDETERMINATE_UNKNOWN,
      releases: false,
    });
    return kept ? 'indeterminate' : 'lostLease';
  }
  const cost = parseProviderCost(outcome.cost);
  if (outcome.accepted && outcome.recorded) {
    const done = await finish({
      state: OUTBOX_ACCEPTED,
      providerReference: outcome.providerReference,
      cost,
      releases: false,
    });
    return done ? 'accepted' : 'lostLease';
  }
  if (outcome.accepted) {
    const kept = await finish({
      state: OUTBOX_INDETERMINATE,
      reason: INDETERMINATE_UNRECORDED,
      providerReference: outcome.providerReference,
      cost,
      releases: false,
    });
    return kept ? 'indeterminate' : 'lostLease';
  }
  const failed = await finish({
    state: OUTBOX_FAILED,
    reason: FAIL_PROVIDER_REFUSED,
    releases: true,
  });
  return failed ? 'failed' : 'lostLease';
}
