import { CeremonyReleaseGuard } from '../auth-ceremonies/ceremony-release.guard';
import { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AUTH_HOOK_SECRET_ENV,
  AuthHookSecretGuard,
} from './auth-hook-secret.guard';
import { AuthHookController } from './auth-hook.controller';
import {
  AUTH_HOOK_IDEMPOTENCY_PREFIX,
  AUTH_HOOK_LOGIN_ATTEMPT_OPERATION,
  AuthHookCallbackContractGuard,
  bindProviderIdempotencyKey,
  callbackRejectionException,
  evaluateAuthHookCallback,
  invalidLoginAttemptProperties,
  providerCorrelationId,
  providerSentAt,
  publishedAuthHookOperations,
} from './auth-hook-callback-contract.helper';

/**
 * FR-010 / US-82.5 (BP-BLUEPRINT-0421-001): every clause of the provider
 * callback contract is its own typed failure and none falls back to public
 * access.
 */
describe('FR-010 auth-hook callback contract', () => {
  const SECRET = 'feature-82-hook-secret';
  const NOW = new Date('2026-11-10T12:00:00.000Z');
  const DEV_ENV = { NODE_ENV: 'test' };
  const PROD_ENV = { NODE_ENV: 'production' };
  const ORIGINAL = process.env[AUTH_HOOK_SECRET_ENV];

  const validBody = () => ({
    user_id: '7d0f5c1e-4b8a-4f3e-9c2d-1a2b3c4d5e6f',
    success: false,
    ip_address: '203.0.113.7',
  });
  const validHeaders = () => ({
    authorization: `Bearer ${SECRET}`,
    'webhook-id': 'msg_2Kf9xYz0001',
    'webhook-timestamp': String(Math.floor(NOW.getTime() / 1000)),
  });
  const ctxFor = (req: { headers: Record<string, unknown>; body?: unknown }) =>
    ({
      switchToHttp: () => ({ getRequest: () => req }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    process.env[AUTH_HOOK_SECRET_ENV] = SECRET;
  });
  afterEach(() => {
    if (ORIGINAL === undefined) delete process.env[AUTH_HOOK_SECRET_ENV];
    else process.env[AUTH_HOOK_SECRET_ENV] = ORIGINAL;
  });

  it('is wired after the secret guard on the controller', () => {
    // FR-002 (feature 05): the ceremony release gate runs first, then the
    // secret, then this contract guard.
    expect(Reflect.getMetadata(GUARDS_METADATA, AuthHookController)).toEqual([
      CeremonyReleaseGuard,
      AuthHookSecretGuard,
      AuthHookCallbackContractGuard,
    ]);
  });

  it('carries an explicit throttle override on the hook route', () => {
    const handler = AuthHookController.prototype.recordLoginAttempt;
    const keys = Reflect.getMetadataKeys(handler) as string[];
    expect(keys.some((k) => k.startsWith('THROTTLER:LIMIT'))).toBe(true);
  });

  it('satisfies the contract for an authenticated, published, correlated, fresh, valid request', () => {
    const { verdict } = evaluateAuthHookCallback(
      ctxFor({ headers: validHeaders(), body: validBody() }),
      DEV_ENV,
      NOW,
    );
    expect(verdict).toEqual({ satisfied: true, publicFallback: false });
  });

  it('publishes nothing in a release-restricted runtime (deny by default)', () => {
    expect(publishedAuthHookOperations(PROD_ENV)).toEqual([]);
    expect(
      publishedAuthHookOperations({ NODE_ENV: 'test', VERCEL: '1' }),
    ).toEqual([]);
    expect(publishedAuthHookOperations(DEV_ENV)).toEqual([
      AUTH_HOOK_LOGIN_ATTEMPT_OPERATION,
    ]);
    const { verdict } = evaluateAuthHookCallback(
      ctxFor({ headers: validHeaders(), body: validBody() }),
      PROD_ENV,
      NOW,
    );
    expect(verdict.rejection).toBe('CALLBACK_NOT_PUBLISHED');
    expect(verdict.publicFallback).toBe(false);
  });

  it('rejects a callback without raw authentication with its own contract', () => {
    const headers = { ...validHeaders(), authorization: 'Bearer wrong' };
    const { verdict } = evaluateAuthHookCallback(
      ctxFor({ headers, body: validBody() }),
      DEV_ENV,
      NOW,
    );
    expect(verdict.rejection).toBe('CALLBACK_UNAUTHENTICATED');
    delete process.env[AUTH_HOOK_SECRET_ENV];
    expect(
      evaluateAuthHookCallback(
        ctxFor({ headers: validHeaders(), body: validBody() }),
        DEV_ENV,
        NOW,
      ).verdict.rejection,
    ).toBe('CALLBACK_UNAUTHENTICATED');
  });

  it('validates strictly: unknown fields, wrong types and non-objects are invalid', () => {
    expect(invalidLoginAttemptProperties(validBody())).toEqual([]);
    expect(
      invalidLoginAttemptProperties({ ...validBody(), tenant_id: 'x' }),
    ).toEqual(['tenant_id']);
    expect(
      invalidLoginAttemptProperties({ ...validBody(), success: 'no' }),
    ).toEqual(['success']);
    expect(invalidLoginAttemptProperties(null)).toEqual(['body']);
    expect(invalidLoginAttemptProperties([validBody()])).toEqual(['body']);
    const { verdict, invalidProperties } = evaluateAuthHookCallback(
      ctxFor({
        headers: validHeaders(),
        body: { ...validBody(), role: 'admin' },
      }),
      DEV_ENV,
      NOW,
    );
    expect(verdict.rejection).toBe('CALLBACK_INPUT_INVALID');
    expect(invalidProperties).toEqual(['role']);
  });

  it('requires a present, bounded provider correlation id', () => {
    expect(providerCorrelationId({ headers: {} } as never)).toBeNull();
    expect(
      providerCorrelationId({
        headers: { 'webhook-id': 'a'.repeat(129) },
      } as never),
    ).toBeNull();
    expect(
      providerCorrelationId({
        headers: { 'webhook-id': 'has space' },
      } as never),
    ).toBeNull();
    expect(
      providerCorrelationId({ headers: { 'webhook-id': ['a', 'b'] } } as never),
    ).toBeNull();
    const headers: Record<string, unknown> = validHeaders();
    delete headers['webhook-id'];
    expect(
      evaluateAuthHookCallback(
        ctxFor({ headers, body: validBody() }),
        DEV_ENV,
        NOW,
      ).verdict.rejection,
    ).toBe('CALLBACK_CORRELATION_MISSING');
  });

  it('rejects a stale or missing provider timestamp', () => {
    expect(
      providerSentAt({ headers: { 'webhook-timestamp': 'abc' } } as never),
    ).toBeNull();
    const stale = {
      ...validHeaders(),
      'webhook-timestamp': String(Math.floor(NOW.getTime() / 1000) - 301),
    };
    expect(
      evaluateAuthHookCallback(
        ctxFor({ headers: stale, body: validBody() }),
        DEV_ENV,
        NOW,
      ).verdict.rejection,
    ).toBe('CALLBACK_STALE');
    const headers: Record<string, unknown> = validHeaders();
    delete headers['webhook-timestamp'];
    expect(
      evaluateAuthHookCallback(
        ctxFor({ headers, body: validBody() }),
        DEV_ENV,
        NOW,
      ).verdict.rejection,
    ).toBe('CALLBACK_STALE');
  });

  it.each([
    ['CALLBACK_NOT_PUBLISHED', ErrorCode.AUTH_CALLBACK_NOT_PUBLISHED, 404],
    ['CALLBACK_UNAUTHENTICATED', ErrorCode.AUTH_CALLBACK_UNAUTHENTICATED, 401],
    ['CALLBACK_INPUT_INVALID', ErrorCode.AUTH_CALLBACK_INPUT_INVALID, 422],
    [
      'CALLBACK_CORRELATION_MISSING',
      ErrorCode.AUTH_CALLBACK_CORRELATION_MISSING,
      422,
    ],
    [
      'CALLBACK_IDEMPOTENCY_MISSING',
      ErrorCode.AUTH_CALLBACK_IDEMPOTENCY_MISSING,
      422,
    ],
    ['CALLBACK_STALE', ErrorCode.AUTH_CALLBACK_STALE, 401],
  ] as const)(
    'maps %s to its own typed DomainException',
    (rejection, code, status) => {
      const error = callbackRejectionException(rejection, ['user_id']);
      expect(error).toBeInstanceOf(DomainException);
      expect(error.getStatus()).toBe(status);
      const body = error.getResponse() as {
        code: string;
        details: Record<string, unknown>;
      };
      expect(body.code).toBe(code);
      expect(body.details.publicFallback).toBe(false);
      expect(body.details.rejection).toBe(rejection);
    },
  );

  it('never echoes protected identifiers in a rejection body', () => {
    const guard = new AuthHookCallbackContractGuard();
    const body = { ...validBody(), extra: 'x' };
    let thrown: unknown;
    try {
      guard.canActivate(ctxFor({ headers: validHeaders(), body }));
    } catch (error) {
      thrown = error;
    }
    const serialized = JSON.stringify(
      (thrown as DomainException).getResponse(),
    );
    expect(serialized).not.toContain(body.user_id);
    expect(serialized).not.toContain('203.0.113.7');
    expect(serialized).not.toContain('msg_2Kf9xYz0001');
    expect(serialized).not.toContain(SECRET);
  });

  it('binds the provider correlation id as the Idempotency-Key for replay handling', () => {
    const req = {
      headers: {
        ...validHeaders(),
        // The guard reads the server clock, so the delivery must be fresh.
        'webhook-timestamp': String(Math.floor(Date.now() / 1000)),
        'x-idempotency-key': 'caller-chosen',
      } as Record<string, unknown>,
      body: validBody(),
    };
    const previousEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';
    try {
      expect(new AuthHookCallbackContractGuard().canActivate(ctxFor(req))).toBe(
        true,
      );
    } finally {
      process.env.NODE_ENV = previousEnv;
    }
    expect(req.headers['idempotency-key']).toBe(
      `${AUTH_HOOK_IDEMPOTENCY_PREFIX}msg_2Kf9xYz0001`,
    );
    expect(req.headers['x-idempotency-key']).toBeUndefined();
    const other = {
      headers: { 'idempotency-key': 'caller' } as Record<string, string>,
    };
    bindProviderIdempotencyKey(other as never, 'msg_1');
    expect(other.headers['idempotency-key']).toBe('auth-hook:msg_1');
  });
});
