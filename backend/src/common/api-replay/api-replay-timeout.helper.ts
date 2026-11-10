/**
 * BPB-API-REPLAY FR-010 / US-56.5 (server side) — a timeout or lost outcome
 * after a possible effect is answered with an indeterminate code carrying the
 * reconciliation identity, never a generic 502/504 or permission to resend.
 */
import { HttpException } from '@nestjs/common';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import type { ApiReplayPolicyDeclaration } from './api-replay-policy.decorator';

export function apiReplayIndeterminate(
  policy: Pick<ApiReplayPolicyDeclaration, 'catalogueOperationId'>,
  intentId: string,
  effectId?: string,
): DomainException {
  return new DomainException(
    ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE,
    'We could not confirm this action. Check its status before retrying.',
    {
      reconciliation_identity: {
        catalogue_operation_id: policy.catalogueOperationId,
        intent_id: intentId,
        ...(effectId ? { effect_id: effectId } : {}),
      },
      client_replay_policy: 'RECONCILE_BEFORE_RETRY',
    },
  );
}

const GATEWAY_STATUSES = new Set([502, 503, 504]);

/** Is this failure a timeout or gateway loss after which an effect may exist? */
export function isPossibleEffectTimeout(err: unknown): boolean {
  if (err instanceof DomainException) return false;
  if (err instanceof HttpException)
    return GATEWAY_STATUSES.has(err.getStatus());
  if (!(err instanceof Error)) return false;
  return (
    err.name === 'TimeoutError' ||
    err.name === 'AbortError' ||
    /ETIMEDOUT|ECONNRESET|ESOCKETTIMEDOUT/.test(err.message)
  );
}

/** Maps a timeout after a possible effect to the indeterminate identity. */
export function mapPossibleEffectTimeout(
  err: unknown,
  policy: Pick<ApiReplayPolicyDeclaration, 'catalogueOperationId'>,
  intentId: string,
  effectId?: string,
): unknown {
  return isPossibleEffectTimeout(err)
    ? apiReplayIndeterminate(policy, intentId, effectId)
    : err;
}
