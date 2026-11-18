/**
 * FR-011 (server side) — a declared route is served only through the intent
 * primitive, under the exact binding a client replay must keep unchanged
 * (principal, scope, body digest, operation, intent and idempotency key).
 * Anything that cannot be bound is refused before any write.
 */
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { Reflector } from '@nestjs/core';
import { SKIP_IDEMPOTENCY_KEY } from '../skip-idempotency.decorator';
import { API_REPLAY_POLICY_KEY } from './api-replay-policy.decorator';
import { FakeReplayDb } from './api-replay.spec-helper';
import {
  DeclaredController,
  I,
  T,
  UndeclaredController,
  effectHandler,
  httpContext,
  interceptor,
  request,
  run,
} from './api-replay-dispatch.spec-helper';

const codeOf = (e: unknown) =>
  e instanceof DomainException ? e.code : undefined;

describe('FR-011 declared-route dispatch binds every replay field server-side', () => {
  it('a declared route is routed to the intent primitive and its effect runs inside the intent transaction', async () => {
    const db = new FakeReplayDb();
    const req = request();
    const { context } = httpContext(req);
    const { next, calls } = effectHandler(req);
    const body = await run(interceptor(db), context, next);
    expect(body).toEqual({ id: `${T}:${I}` });
    expect(calls).toEqual({ count: 1, sawTx: true });
    const row = [...db.rows.values()][0];
    expect(row).toMatchObject({
      tenant_id: T,
      organization_id: '22222222-2222-4222-8222-222222222222',
      intent_id: I,
      catalogue_operation_id: 'TEST.CREATE',
      state: 'COMPLETED',
      digest_version: 1,
    });
    expect(req.apiReplayIntent).toEqual({
      catalogueOperationId: 'TEST.CREATE',
      intentId: I,
    });
    expect(req.apiReplayTx).toBeUndefined();
  });

  it('the declaration is read through Reflector and the global interceptor stays skipped', () => {
    const reflector = new Reflector();
    const handler = DeclaredController.prototype.create;
    expect(reflector.get(API_REPLAY_POLICY_KEY, handler)).toMatchObject({
      catalogueOperationId: 'TEST.CREATE',
      clientPolicy: 'AFTER_REFRESH',
    });
    expect(reflector.get(SKIP_IDEMPOTENCY_KEY, handler)).toBe(true);
  });

  it('an undeclared route is untouched: no reservation, no binding checks', async () => {
    const db = new FakeReplayDb();
    const req = request({ headers: {} });
    const { context } = httpContext(req, UndeclaredController);
    const next = { handle: jest.fn(() => ({ pipe: jest.fn() })) };
    const out = interceptor(db).intercept(context, next as never);
    expect(next.handle).toHaveBeenCalledTimes(1);
    expect(out).toBe(next.handle.mock.results[0].value);
    expect(db.rows.size).toBe(0);
  });

  it.each([
    ['a missing Idempotency-Key', { headers: {} }],
    ['a missing intent_id', { body: { name: 'x' } }],
    ['a malformed intent_id', { body: { intent_id: 'not-a-uuid' } }],
    ['no tenant on the principal', { user: { sub: 'a' }, tenantId: undefined }],
    [
      'a tenant-wide caller on a school-scoped operation',
      { organizationScope: { tenantWide: true, organizationIds: [] } },
    ],
    [
      'a caller spanning two schools',
      {
        organizationScope: {
          tenantWide: false,
          organizationIds: [
            '22222222-2222-4222-8222-222222222222',
            '66666666-6666-4666-8666-666666666666',
          ],
        },
      },
    ],
  ])('%s is refused before any write', async (_label, over) => {
    const db = new FakeReplayDb();
    const req = request(over as never);
    const { context } = httpContext(req);
    const { next, calls } = effectHandler(req);
    const err = await run(interceptor(db), context, next).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED);
    expect(calls.count).toBe(0);
    expect(db.rows.size).toBe(0);
  });

  it('the same key with a different body digest is a conflict and runs no second effect', async () => {
    const db = new FakeReplayDb();
    const first = request();
    const ctx1 = httpContext(first);
    await run(interceptor(db), ctx1.context, effectHandler(first).next);
    const changed = request({ body: { intent_id: I, name: 'other' } });
    const ctx2 = httpContext(changed);
    const { next, calls } = effectHandler(changed);
    const err = await run(interceptor(db), ctx2.context, next).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.IDEMPOTENCY_KEY_CONFLICT);
    expect(calls.count).toBe(0);
    expect(db.businessIntents.size).toBe(1);
  });

  it('a different principal reusing the key is a conflict (principal is in the digest)', async () => {
    const db = new FakeReplayDb();
    const first = request();
    await run(
      interceptor(db),
      httpContext(first).context,
      effectHandler(first).next,
    );
    const other = request({
      user: { sub: '77777777-7777-4777-8777-777777777777', tenant_id: T },
    } as never);
    const err = await run(
      interceptor(db),
      httpContext(other).context,
      effectHandler(other).next,
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.IDEMPOTENCY_KEY_CONFLICT);
  });

  it('an unadmitted replay window or retention keeps the declared route disabled', async () => {
    const db = new FakeReplayDb();
    const req = request();
    const { next, calls } = effectHandler(req);
    const err = await run(
      interceptor(db, { refusal: 'RETENTION_NOT_CONFIGURED' }),
      httpContext(req).context,
      next,
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.IDEMPOTENCY_WINDOW_NOT_CONFIGURED);
    expect(calls.count).toBe(0);
  });
});
