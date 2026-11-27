/**
 * Test-only wiring for the ApiReplayDispatchInterceptor specs (FR-011,
 * US-56.5): a declared and an undeclared controller, an HTTP execution context
 * and a handler that commits one business effect through the request's intent
 * transaction.
 */
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { defer, from, lastValueFrom } from 'rxjs';
import { ApiReplayDispatchInterceptor } from './api-replay-dispatch.interceptor';
import type { ApiReplayRequest } from './api-replay-dispatch.helper';
import { ApiReplayPolicy } from './api-replay-policy.decorator';
import { FakeReplayDb } from './api-replay.spec-helper';

export const T = '11111111-1111-4111-8111-111111111111';
export const O = '22222222-2222-4222-8222-222222222222';
export const I = '33333333-3333-4333-8333-333333333333';
export const ACTOR = '55555555-5555-4555-8555-555555555555';
export const admitted = {
  maxReplayWindowMs: 86_400_000,
  retentionMs: 172_800_000,
};

export class DeclaredController {
  @ApiReplayPolicy({
    catalogueOperationId: 'TEST.CREATE',
    semantic: 'CREATE',
    schoolScoped: true,
    digestVersion: 1,
  })
  create(): void {}
}

export class UndeclaredController {
  create(): void {}
}

export function request(
  over: Partial<ApiReplayRequest> & { headers?: Record<string, string> } = {},
): ApiReplayRequest {
  return {
    method: 'POST',
    path: '/api/v1/test',
    headers: { 'idempotency-key': 'key-0001' },
    body: { intent_id: I, name: 'x' },
    query: {},
    params: {},
    user: { sub: ACTOR, tenant_id: T },
    tenantId: T,
    organizationScope: { tenantWide: false, organizationIds: [O] },
    ...over,
  } as unknown as ApiReplayRequest;
}

export function httpContext(
  req: ApiReplayRequest,
  controller: new () => object = DeclaredController,
) {
  const response = { setHeader: jest.fn() };
  const proto = controller.prototype as Record<string, unknown>;
  const context = {
    getType: () => 'http',
    getHandler: () => proto.create,
    getClass: () => controller,
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;
  return { context, response };
}

/** A handler that writes its effect through req.apiReplayTx, counting calls. */
export function effectHandler(req: ApiReplayRequest, fail?: () => unknown) {
  const calls = { count: 0, sawTx: false };
  const next: CallHandler = {
    handle: () =>
      defer(() =>
        from(
          (async () => {
            calls.count += 1;
            const tx = req.apiReplayTx as unknown as {
              business: { insert: (t: string, i: string) => Promise<object> };
            };
            calls.sawTx = !!tx;
            const row = await tx.business.insert(T, I);
            if (fail) throw fail();
            return { id: (row as { id: string }).id };
          })(),
        ),
      ),
  };
  return { next, calls };
}

export function interceptor(
  db: FakeReplayDb,
  config: object = admitted,
): ApiReplayDispatchInterceptor {
  return new ApiReplayDispatchInterceptor(
    db as never,
    new Reflector(),
    config as never,
  );
}

export async function run(
  i: ApiReplayDispatchInterceptor,
  context: ExecutionContext,
  next: CallHandler,
): Promise<unknown> {
  return lastValueFrom(i.intercept(context, next));
}
