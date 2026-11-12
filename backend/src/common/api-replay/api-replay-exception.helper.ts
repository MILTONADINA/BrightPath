/**
 * BPB-API-REPLAY FR-010 / US-56.5 (D4 filter layer) — the global exception
 * filter's view of a declared replay route.
 *
 * The dispatch interceptor already maps a possible-effect timeout, but a
 * timeout or gateway loss can also surface past it (a later interceptor, a
 * stream error). When the request carries the dispatch mark, any such failure
 * becomes IDEMPOTENCY.EFFECT.INDETERMINATE with the reconciliation identity, so
 * no path answers a declared operation with a generic gateway failure. An
 * indeterminate answer never carries a resend instruction (no Retry-After).
 */
import type { Response } from 'express';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import type { ApiReplayRequest } from './api-replay-dispatch.helper';
import { mapPossibleEffectTimeout } from './api-replay-timeout.helper';

export function resolveApiReplayException(
  exception: unknown,
  request: unknown,
): unknown {
  const mark = (request as ApiReplayRequest | undefined)?.apiReplayIntent;
  if (!mark) return exception;
  return mapPossibleEffectTimeout(
    exception,
    { catalogueOperationId: mark.catalogueOperationId },
    mark.intentId,
  );
}

/** Strips any resend instruction from an indeterminate answer. */
export function withholdResendInstruction(
  exception: unknown,
  response: Pick<Response, 'removeHeader'> | undefined,
): void {
  if (
    exception instanceof DomainException &&
    exception.code === ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE
  ) {
    response?.removeHeader?.('Retry-After');
  }
}
