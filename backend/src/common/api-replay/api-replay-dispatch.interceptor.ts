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
 * A route may also declare one operation per path-parameter value
 * (@ApiReplayPolicyByParam) or per body-field value (@ApiReplayPolicyByBody,
 * e.g. POST /sync/intents keyed by `operation_id`); the value selects the
 * operation and an unlisted value is refused before any write.
 *
 * A `perIntent` declaration wraps nothing here: the handler serves each intent
 * through the primitive itself (api-replay-per-intent.helper.ts).
 *
 * OPEN (ADR-007, not accepted): the catalogue_operation_id values in use are
 * typed placeholders until the operation catalogue assigns them; every declared
 * route also stays refused (IDEMPOTENCY.WINDOW.NOT_CONFIGURED) until the
 * retention is admitted (O-56-1).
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
  API_REPLAY_BODY_POLICY_KEY,
  API_REPLAY_PARAM_POLICY_KEY,
  API_REPLAY_POLICY_KEY,
  type ApiReplayBodyPolicyDeclaration,
  type ApiReplayParamPolicyDeclaration,
  type ApiReplayPolicyDeclaration,
} from './api-replay-policy.decorator';
import {
  runApiReplayIntent,
  type ApiReplayIntentClient,
} from './api-replay-intent-transaction.helper';
import { mapPossibleEffectTimeout } from './api-replay-timeout.helper';
import { bindApiReplayRun } from './api-replay-per-intent.helper';
import type { ApiReplayAdmittedConfig } from './api-replay-window.config';
import {
  API_REPLAY_CONFIG,
  API_REPLAY_RESPONSE_HEADER,
  apiReplayBinding,
  apiReplayRequestPolicy,
  type ApiReplayAnyDeclaration,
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
    if (context.getType() !== 'http') return next.handle();
    const targets = [context.getHandler(), context.getClass()];
    const declared =
      this.reflector.getAllAndOverride<ApiReplayPolicyDeclaration | undefined>(
        API_REPLAY_POLICY_KEY,
        targets,
      ) ??
      this.reflector.getAllAndOverride<
        ApiReplayParamPolicyDeclaration | undefined
      >(API_REPLAY_PARAM_POLICY_KEY, targets) ??
      this.reflector.getAllAndOverride<
        ApiReplayBodyPolicyDeclaration | undefined
      >(API_REPLAY_BODY_POLICY_KEY, targets);
    if (!declared) return next.handle();
    const http = context.switchToHttp();
    const request = http.getRequest<ApiReplayRequest>();
    const response = http.getResponse<Response>();
    if ('perIntent' in declared && declared.perIntent) {
      bindApiReplayRun(this.prisma, this.config, declared, request, response);
      return next.handle();
    }
    return from(this.dispatch(declared, request, response, next));
  }

  private async dispatch(
    declared: ApiReplayAnyDeclaration,
    request: ApiReplayRequest,
    response: Response,
    next: CallHandler,
  ): Promise<unknown> {
    // Both refuse (before any write): an undeclared parameter value, or an
    // incomplete binding.
    const policy = apiReplayRequestPolicy(request, declared);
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
            return await lastValueFrom<unknown, undefined>(next.handle(), {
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
