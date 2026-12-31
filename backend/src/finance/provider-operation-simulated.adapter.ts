import { createHash } from 'crypto';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import {
  NoLiveProviderAdapter,
  type ProviderDispatchRequest,
  type ProviderDispatchResult,
  type ProviderOperationAdapter,
} from './provider-operation-adapter';
import type { ProviderMandateRevokeAdapter } from './provider-mandate-revoke.helper';

/** The explicit practice setting; only the exact value `true` turns it on. */
export const PROVIDER_PRACTICE_SETTING = 'PROVIDER_PRACTICE_ADAPTER';

/**
 * PROVISIONAL practice sentinel: a minor-unit amount ending in these digits
 * loses its answer after the send, so reconciliation by query can be practised.
 */
const LOST_ANSWER_SUFFIX = '408';

/**
 * Feature 75 practice adapter. It opens no socket and keeps no state: every
 * answer is a function of the request, so a query on any instance answers the
 * same way. It acts only on SANDBOX requests; a LIVE request is NOT_SENT.
 */
export class SimulatedProviderOperationAdapter
  implements ProviderOperationAdapter, ProviderMandateRevokeAdapter
{
  dispatch(request: ProviderDispatchRequest): Promise<ProviderDispatchResult> {
    if (request.environment !== 'SANDBOX') return answer(request, 'NOT_SENT');
    if (request.amountMinor?.endsWith(LOST_ANSWER_SUFFIX)) {
      return answer(request, 'TIMEOUT_AFTER_SEND');
    }
    // A card entry is still open at the hosted page until it is queried.
    if (request.operation === 'TOKENIZE') {
      return answer(request, 'ACCEPTED', {
        hostedEntryRef: reference('entry', request),
      });
    }
    return answer(request, 'SUCCEEDED');
  }

  query(request: ProviderDispatchRequest): Promise<ProviderDispatchResult> {
    if (request.environment !== 'SANDBOX') return answer(request, 'NOT_SENT');
    return answer(
      request,
      'SUCCEEDED',
      request.operation === 'TOKENIZE'
        ? { providerToken: reference('token', request) }
        : {},
    );
  }

  revokeMandate(
    request: ProviderDispatchRequest,
  ): Promise<ProviderDispatchResult> {
    return answer(
      request,
      request.environment === 'SANDBOX' ? 'SUCCEEDED' : 'NOT_SENT',
    );
  }
}

/**
 * Derived from the effect id, in letters only, so that no reference can ever
 * look like a card number to the write path's canary (FR-011).
 */
function reference(kind: string, request: ProviderDispatchRequest): string {
  const letters = createHash('sha256')
    .update(`${kind}:${request.effectId}`)
    .digest('hex')
    .slice(0, 32)
    .replace(/\d/g, (digit) => 'ghijklmnop'[Number(digit)]);
  return `practice-${kind}-${letters}`;
}

function answer(
  request: ProviderDispatchRequest,
  outcome: ProviderDispatchResult['outcome'],
  extra: Partial<ProviderDispatchResult> = {},
): Promise<ProviderDispatchResult> {
  const sent = outcome !== 'NOT_SENT';
  return Promise.resolve({
    outcome,
    providerRef: sent ? reference('ref', request) : null,
    accountRef: sent ? request.accountRef : null,
    currency: sent ? request.currency : null,
    ...extra,
  });
}

/**
 * The practice adapter needs BOTH a runtime that is not release restricted and
 * the explicit practice setting; every other case is the no-live adapter.
 */
export function providerOperationAdapterFor(
  env: Readonly<Record<string, string | undefined>>,
): ProviderOperationAdapter {
  return !isReleaseRestrictedRuntime(env) &&
    env[PROVIDER_PRACTICE_SETTING] === 'true'
    ? new SimulatedProviderOperationAdapter()
    : new NoLiveProviderAdapter();
}
