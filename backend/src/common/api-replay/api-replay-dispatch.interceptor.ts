/**
 * BPB-API-REPLAY FR-010 / FR-011 / US-56.5 (server side) — the dispatch that
 * makes @ApiReplayPolicy effective.
 *
 * @ApiReplayPolicy sets API_REPLAY_POLICY_KEY and SkipIdempotency, so without
 * this interceptor a declared route would lose every replay protection. Here:
 *  - an UNDECLARED route is untouched (the global IdempotencyInterceptor still
 *    serves it);
 *  - a DECLARED route is served only through the intent primitive
 *    (runApiReplayIntent): tenant AND school predicates, intent_id, versioned
 *    semantic digest, IDEMPOTENCY.KEY.CONFLICT on a digest mismatch, and the
 *    stored result (flagged Idempotent-Replay: true) on a replay;
 *  - a missing Idempotency-Key or intent_id is refused before any write;
 *  - a timeout after a possible effect is answered with
 *    IDEMPOTENCY.EFFECT.INDETERMINATE carrying the reconciliation identity and
 *    client_replay_policy RECONCILE_BEFORE_RETRY, never a 502/504 or a resend.
 *
 * Registered globally from ApiReplayModule (APP_INTERCEPTOR), the same pattern
 * app.module.ts uses for IdempotencyInterceptor.
 *
 * OPEN (ADR-007, not accepted): no existing business controller is decorated
 * yet, because the catalogue_operation_id vocabulary belongs to the operation
 * catalogue. Until then this dispatch serves no production route.
 */
import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { from, lastValueFrom, Observable } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';
import {
  API_REPLAY_POLICY_KEY,
  type ApiReplayPolicyDeclaration,
} from './api-replay-policy.decorator';
import {
  runApiReplayIntent,
  type ApiReplayIntentClient,
} from './api-replay-intent-transaction.helper';
import { mapPossibleEffectTimeout } from './api-replay-timeout.helper';
import type { ApiReplayAdmittedConfig } from './api-replay-window.config';
import {
  API_REPLAY_CONFIG,
  API_REPLAY_RESPONSE_HEADER,
  apiReplayBinding,
  type ApiReplayRequest,
} from './api-replay-dispatch.helper';

@Injectable()
export class ApiReplayDispatchInterceptor implements NestInterceptor {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
    @Inject(API_REPLAY_CONFIG)
    private readonly config: ApiReplayAdmittedConfig,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const policy = this.reflector.getAllAndOverride<
      ApiReplayPolicyDeclaration | undefined
    >(API_REPLAY_POLICY_KEY, [context.getHandler(), context.getClass()]);
    if (!policy || context.getType() !== 'http') return next.handle();
    const http = context.switchToHttp();
    const request = http.getRequest<ApiReplayRequest>();
    const response = http.getResponse<Response>();
    return from(this.dispatch(policy, request, response, next));
  }

  private async dispatch(
    policy: ApiReplayPolicyDeclaration,
    request: ApiReplayRequest,
    response: Response,
    next: CallHandler,
  ): Promise<unknown> {
    // Refuses (before any write) when the binding is incomplete.
    const binding = apiReplayBinding(request, policy);
    request.apiReplayIntent = {
      catalogueOperationId: policy.catalogueOperationId,
      intentId: binding.intentId,
    };
    try {
      const result = await runApiReplayIntent(
        this.prisma as unknown as ApiReplayIntentClient,
        this.config,
        policy,
        binding,
        async (tx) => {
          request.apiReplayTx = tx;
          try {
            return await lastValueFrom(next.handle(), {
              defaultValue: undefined,
            });
          } finally {
            request.apiReplayTx = undefined;
          }
        },
      );
      if (result.replayed) {
        response.setHeader?.(API_REPLAY_RESPONSE_HEADER, 'true');
      }
      return result.body;
    } catch (err) {
      throw mapPossibleEffectTimeout(err, policy, binding.intentId);
    }
  }
}
