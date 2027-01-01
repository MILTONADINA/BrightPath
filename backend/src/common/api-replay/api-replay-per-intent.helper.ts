/**
 * BPB-API-REPLAY — a route whose handler dispatches each intent itself
 * (`perIntent` body declarations: POST /sync/intents and /sync/intents/batch).
 *
 * The handler is not wrapped in one transaction. It gets `apiReplayRun`, which
 * serves ONE intent through the intent primitive: its reservation, effect and
 * completion record commit together, and a refusal rolls all of them back, so
 * the handler can still check admission before and retain a conflict after.
 * The single form takes its key from the Idempotency-Key header, which must be
 * the record's own `idempotency_key`; a batch item takes it from the record.
 * Either way one intent has one stored identity.
 */
import type { Response } from 'express';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { SERIALIZABLE_TX } from '../joined-transaction.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ApiReplayBodyPolicyDeclaration } from './api-replay-policy.decorator';
import {
  API_REPLAY_RESPONSE_HEADER,
  apiReplayBinding,
  apiReplayIdempotencyKey,
  apiReplayRequestPolicy,
  type ApiReplayRequest,
} from './api-replay-dispatch.helper';
import {
  runApiReplayIntent,
  type ApiReplayTx,
} from './api-replay-intent-transaction.helper';
import { mapPossibleEffectTimeout } from './api-replay-timeout.helper';
import type { ApiReplayAdmittedConfig } from './api-replay-window.config';

export type ApiReplayEffect<T> = (tx: ApiReplayTx) => Promise<T>;

/** `item` is the batch position; absent for the single form. */
export type ApiReplayRun = <T>(
  effect: ApiReplayEffect<T>,
  item?: number,
) => Promise<T>;

export type ApiReplayPerIntentRequest = ApiReplayRequest & {
  apiReplayRun?: ApiReplayRun;
};

function batchItems(req: ApiReplayRequest, field: string): unknown[] | null {
  const body = req.body as Record<string, unknown> | undefined;
  const items = body?.[field];
  return Array.isArray(items) ? (items as unknown[]) : null;
}

/** The request as one intent sees it: its own body and key, nothing else. */
function intentRequest(
  req: ApiReplayRequest,
  body: unknown,
  key: unknown,
): ApiReplayRequest {
  return {
    user: req.user,
    tenantId: req.tenantId,
    organizationScope: req.organizationScope,
    headers: { 'idempotency-key': key },
    params: {},
    query: {},
    body,
  } as unknown as ApiReplayRequest;
}

function singleRequest(req: ApiReplayRequest): ApiReplayRequest {
  const key = apiReplayIdempotencyKey(req);
  const body = req.body as { idempotency_key?: unknown } | undefined;
  if (body?.idempotency_key !== key) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED,
      'The Idempotency-Key header must be the record idempotency_key',
    );
  }
  return intentRequest(req, req.body, key);
}

/**
 * Gives the handler its per-intent dispatch. A single-form request that cannot
 * be bound is refused here, before the handler reads anything.
 */
export function bindApiReplayRun(
  prisma: PrismaService,
  config: ApiReplayAdmittedConfig,
  declared: ApiReplayBodyPolicyDeclaration,
  request: ApiReplayPerIntentRequest,
  response: Response,
): void {
  const field = declared.perIntent?.batchField ?? '';
  const items = batchItems(request, field);
  if (!items) {
    const one = singleRequest(request);
    apiReplayBinding(one, apiReplayRequestPolicy(one, declared));
  }
  const client = {
    $transaction: <T>(fn: ApiReplayEffect<T>) =>
      prisma.$transaction(fn, SERIALIZABLE_TX),
    idempotency_keys: prisma.idempotency_keys,
  };
  request.apiReplayRun = async <T>(
    effect: ApiReplayEffect<T>,
    item?: number,
  ): Promise<T> => {
    const body = item === undefined ? undefined : items?.[item];
    const record = body as { idempotency_key?: unknown } | undefined;
    const one =
      item === undefined
        ? singleRequest(request)
        : intentRequest(request, body, record?.idempotency_key);
    const policy = apiReplayRequestPolicy(one, declared);
    const binding = apiReplayBinding(one, policy);
    try {
      const result = await runApiReplayIntent(
        client,
        config,
        policy,
        binding,
        effect,
      );
      if (result.replayed && item === undefined) {
        response.setHeader?.(API_REPLAY_RESPONSE_HEADER, 'true');
      }
      return result.body;
    } catch (err) {
      throw mapPossibleEffectTimeout(err, policy, binding.intentId);
    }
  };
}
