import {
  ConflictException,
  ExecutionContext,
  CallHandler,
  ServiceUnavailableException,
} from '@nestjs/common';
import { defer, of, throwError, lastValueFrom } from 'rxjs';
import { IdempotencyInterceptor } from './idempotency.interceptor';
import { SkipIdempotency } from '../skip-idempotency.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { idempotencyFingerprint } from '../idempotency-fingerprint.helper';
import { ProvenNoEffectConflict } from '../errors/proven-no-effect-conflict.exception';
import {
  CONFIRMED_EFFECT_FACET,
  confirmedEffectFacetOf,
  semanticRequestInput,
} from './idempotency-effect-digest.helper';
import {
  UX_NON_AUTHORITATIVE_CONFIRMATION_SOURCES,
  assertConfirmationFresh,
  computeEffectDigest,
  confirmationSourceGrantsAuthority,
  exactLiteralConfirmed,
  type UxEffectSubject,
} from '../ux/ux-effect-confirmation.helper';

describe('IdempotencyInterceptor', () => {
  let interceptor: IdempotencyInterceptor;

  const create = jest.fn();
  const findFirst = jest.fn();
  const update = jest.fn();
  const updateMany = jest.fn();
  const deleteMany = jest.fn();
  const prisma = {
    idempotency_keys: { create, findFirst, update, updateMany, deleteMany },
  } as unknown as PrismaService;

  const P2002 = Object.assign(new Error('unique'), { code: 'P2002' });
  const future = () => new Date(Date.now() + 60_000);
  const past = () => new Date(Date.now() - 60_000);

  type RequestInputs = {
    userId?: string;
    actorSub?: string;
    impersonationSessionId?: string;
    body?: unknown;
    query?: Record<string, unknown>;
    params?: Record<string, string>;
    userRoles?: string[];
    authorizedRoles?: string[];
    organizationScope?: { tenantWide: boolean; organizationIds: string[] };
    roleRows?: Array<{ role?: string; organization_id?: string | null }>;
    authorizedRoleRows?: Array<{
      role?: string;
      organization_id?: string | null;
    }>;
  };

  const requestFingerprint = (inputs: RequestInputs = {}) =>
    idempotencyFingerprint('brightpath-idempotency-request-v2', {
      body: inputs.body,
      query: inputs.query,
      params: inputs.params,
    });
  const principalFingerprint = (inputs: RequestInputs = {}) =>
    idempotencyFingerprint('brightpath-idempotency-principal-v1', {
      sub: inputs.userId ?? null,
      actorSub: inputs.actorSub ?? null,
      impersonationSessionId: inputs.impersonationSessionId ?? null,
      userRoles: [...(inputs.userRoles ?? [])].sort(),
      authorizedRoles: [...(inputs.authorizedRoles ?? [])].sort(),
      organizationScope: {
        tenantWide: inputs.organizationScope?.tenantWide === true,
        organizationIds: [
          ...(inputs.organizationScope?.organizationIds ?? []),
        ].sort(),
      },
      roleRows: [...(inputs.roleRows ?? [])]
        .map((row) => ({
          role: row.role ?? null,
          organizationId: row.organization_id ?? null,
        }))
        .sort((a, b) =>
          `${a.role ?? ''}\u0000${a.organizationId ?? ''}`.localeCompare(
            `${b.role ?? ''}\u0000${b.organizationId ?? ''}`,
          ),
        ),
      authorizedRoleRows: [...(inputs.authorizedRoleRows ?? [])]
        .map((row) => ({
          role: row.role ?? null,
          organizationId: row.organization_id ?? null,
        }))
        .sort((a, b) =>
          `${a.role ?? ''}\u0000${a.organizationId ?? ''}`.localeCompare(
            `${b.role ?? ''}\u0000${b.organizationId ?? ''}`,
          ),
        ),
    });
  const pending = (inputs: RequestInputs = {}) => ({
    __idempotencyVersion: 2,
    __idempotencyPending: true,
    requestFingerprint: requestFingerprint(inputs),
    principalFingerprint: principalFingerprint(inputs),
  });
  const indeterminate = (inputs: RequestInputs = {}) => ({
    __idempotencyVersion: 2,
    __idempotencyIndeterminate: true,
    requestFingerprint: requestFingerprint(inputs),
    principalFingerprint: principalFingerprint(inputs),
  });
  const completed = (response: unknown, inputs: RequestInputs = {}) => ({
    __idempotencyVersion: 2,
    __idempotencyCompleted: true,
    requestFingerprint: requestFingerprint(inputs),
    principalFingerprint: principalFingerprint(inputs),
    response,
  });
  const AUTH_USER: RequestInputs = { userId: 'u' };

  const noHandler = function handler() {};
  class NoController {}

  const mockExecutionContext = (
    method: string,
    headers: Record<string, string> = {},
    path = '/api/v1/things',
    tenantId?: string,
    inputs: RequestInputs = {},
    target: { handler: Function; controller: object } = {
      handler: noHandler,
      controller: NoController,
    },
  ): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          method,
          headers,
          path,
          user: tenantId
            ? {
                sub: inputs.userId ?? 'u',
                tenant_id: tenantId,
                actorSub: inputs.actorSub,
                impersonationSessionId: inputs.impersonationSessionId,
              }
            : undefined,
          body: inputs.body,
          query: inputs.query,
          params: inputs.params,
          userRoles: inputs.userRoles,
          authorizedRoles: inputs.authorizedRoles,
          organizationScope: inputs.organizationScope,
          roleRows: inputs.roleRows,
          authorizedRoleRows: inputs.authorizedRoleRows,
        }),
      }),
      getHandler: () => target.handler,
      getClass: () => target.controller,
    }) as unknown as ExecutionContext;

  const mockCallHandler = (response: unknown): CallHandler => ({
    handle: () => of(response),
  });

  // Let any promise-backed mock bookkeeping settle before asserting.
  const flush = () => new Promise((r) => setImmediate(r));

  type StoredRow = { response: unknown; expires_at: Date };
  const installStatefulStore = (
    seed: Array<[string, StoredRow]> = [],
  ): Map<string, StoredRow> => {
    const store = new Map<string, StoredRow>(seed);
    create.mockImplementation(
      ({ data }: { data: StoredRow & { key: string } }) => {
        if (store.has(data.key)) return Promise.reject(P2002);
        store.set(data.key, {
          response: data.response,
          expires_at: data.expires_at,
        });
        return Promise.resolve({});
      },
    );
    findFirst.mockImplementation(({ where }: { where: { key: string } }) =>
      Promise.resolve(store.get(where.key) ?? null),
    );
    update.mockImplementation(
      ({ where, data }: { where: { key: string }; data: StoredRow }) => {
        const row = store.get(where.key);
        if (!row) return Promise.reject(new Error('missing row'));
        store.set(where.key, { ...row, ...data });
        return Promise.resolve({});
      },
    );
    updateMany.mockImplementation(
      ({
        where,
        data,
      }: {
        where: {
          key: string;
          expires_at?: Date;
          response?: { equals: unknown };
        };
        data: StoredRow;
      }) => {
        const row = store.get(where.key);
        const responseMatches =
          where.response === undefined ||
          JSON.stringify(row?.response) ===
            JSON.stringify(where.response.equals);
        const expiryMatches =
          where.expires_at === undefined ||
          row?.expires_at.getTime() === where.expires_at.getTime();
        if (!row || !responseMatches || !expiryMatches) {
          return Promise.resolve({ count: 0 });
        }
        store.set(where.key, { ...row, ...data });
        return Promise.resolve({ count: 1 });
      },
    );
    return store;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    create.mockResolvedValue({}); // default: reservation wins
    update.mockResolvedValue({});
    updateMany.mockResolvedValue({ count: 1 });
    findFirst.mockResolvedValue(null);
    deleteMany.mockResolvedValue({ count: 1 });
    interceptor = new IdempotencyInterceptor(prisma);
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  describe('passthrough (no caching)', () => {
    it('a route marked SkipIdempotency never reads or writes the cache, even with a key', async () => {
      class SessionController {
        ceremony() {}
      }
      const descriptor = Object.getOwnPropertyDescriptor(
        SessionController.prototype,
        'ceremony',
      )!;
      SkipIdempotency()(SessionController.prototype, 'ceremony', descriptor);
      const ctx = mockExecutionContext(
        'POST',
        { 'x-idempotency-key': 'shared' },
        '/api/v1/things',
        undefined,
        {},
        {
          handler: SessionController.prototype.ceremony,
          controller: SessionController,
        },
      );
      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ csrfToken: 'x' })),
      );
      expect(result).toEqual({ csrfToken: 'x' });
      expect(findFirst).not.toHaveBeenCalled();
      expect(create).not.toHaveBeenCalled();
      expect(update).not.toHaveBeenCalled();
    });

    it('passes through when there is no idempotency key', async () => {
      const ctx = mockExecutionContext('POST', {});
      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ id: 1 })),
      );
      expect(result).toEqual({ id: 1 });
      expect(create).not.toHaveBeenCalled();
    });

    it('passes through for non-mutation methods even with a key', async () => {
      const ctx = mockExecutionContext('GET', { 'x-idempotency-key': 'k1' });
      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ data: 'g' })),
      );
      expect(result).toEqual({ data: 'g' });
      expect(create).not.toHaveBeenCalled();
    });

    // R45: every client sends the platform-standard `idempotency-key` (no x-
    // prefix). Reading only `x-idempotency-key` made this net inert for 100% of
    // real traffic — it must now honor the un-prefixed header.
    it('honors the un-prefixed `idempotency-key` header on a mutation', async () => {
      const ctx = mockExecutionContext('POST', {
        'idempotency-key': 'plain-1',
      });
      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ ok: true })),
      );
      await flush();
      expect(result).toEqual({ ok: true });
      // A reservation was created → the interceptor is no longer inert.
      expect(create).toHaveBeenCalledTimes(1);
      expect(create.mock.calls[0][0].data.key).toContain(':plain-1');
    });
  });

  describe('mutation with idempotency key', () => {
    it.each(['POST', 'PATCH', 'PUT', 'DELETE'])(
      'reserves, runs the handler, and persists the result for %s',
      async (method) => {
        const ctx = mockExecutionContext(method, {
          'x-idempotency-key': `key-${method}`,
        });
        const result = await lastValueFrom(
          interceptor.intercept(ctx, mockCallHandler({ created: true })),
        );
        await flush();
        expect(result).toEqual({ created: true });
        // Reservation insert (atomic lock) with the pending sentinel. The stored
        // key is namespaced; an anonymous caller uses the __none__ namespace.
        const reserveArg = create.mock.calls[0][0];
        // Key namespaces tenant + method + path so one reused client key across
        // two endpoints can't cross-return the wrong cached response.
        expect(reserveArg.data).toMatchObject({
          key: `__none__:${method}:/api/v1/things:key-${method}`,
          tenant_id: null,
          method,
          path: '/api/v1/things',
          response: pending(),
        });
        // Completion update stores the real response under the namespaced key.
        expect(update).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { key: `__none__:${method}:/api/v1/things:key-${method}` },
            data: expect.objectContaining({
              response: completed({ created: true }),
            }),
          }),
        );
      },
    );

    it('returns the cached response and skips the handler when already completed', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({
        response: completed({ id: 'first' }),
        expires_at: future(),
      });
      const handleSpy = jest.fn().mockReturnValue(of({ id: 'second' }));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'dup' });

      const result = await lastValueFrom(
        interceptor.intercept(ctx, { handle: handleSpy }),
      );

      expect(result).toEqual({ id: 'first' });
      expect(handleSpy).not.toHaveBeenCalled();
      expect(update).not.toHaveBeenCalled();
    });

    it('replays only the exact actor/scope/body/query/params tuple', async () => {
      installStatefulStore();
      const baseInputs: RequestInputs = {
        userId: 'actor-a',
        body: { amount: '1.00', metadata: { b: 2, a: 1 } },
        query: { mode: 'apply', page: '1' },
        params: { id: 'invoice-1' },
        userRoles: ['teacher', 'admin'],
        authorizedRoles: ['admin'],
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-b', 'school-a'],
        },
        roleRows: [
          { role: 'teacher', organization_id: 'school-b' },
          { role: 'admin', organization_id: 'school-a' },
        ],
        authorizedRoleRows: [
          { role: 'admin', organization_id: 'school-a' },
          { role: 'teacher', organization_id: 'school-b' },
        ],
      };
      const context = (inputs: RequestInputs) =>
        mockExecutionContext(
          'POST',
          { 'x-idempotency-key': 'effect-bound' },
          '/api/v1/invoices/invoice-1/apply',
          'tenant-a',
          inputs,
        );

      const first = await lastValueFrom(
        interceptor.intercept(
          context(baseInputs),
          mockCallHandler({ id: 'first' }),
        ),
      );
      expect(first).toEqual({ id: 'first' });

      const exactHandler = jest.fn().mockReturnValue(of({ id: 'wrong' }));
      const exact = await lastValueFrom(
        interceptor.intercept(
          context({
            ...baseInputs,
            body: { metadata: { a: 1, b: 2 }, amount: '1.00' },
            query: { page: '1', mode: 'apply' },
            userRoles: ['admin', 'teacher'],
            organizationScope: {
              tenantWide: false,
              organizationIds: ['school-a', 'school-b'],
            },
          }),
          { handle: exactHandler },
        ),
      );
      expect(exact).toEqual({ id: 'first' });
      expect(exactHandler).not.toHaveBeenCalled();

      for (const changed of [
        { ...baseInputs, body: { ...baseInputs.body, amount: '2.00' } },
        { ...baseInputs, query: { mode: 'preview', page: '1' } },
        { ...baseInputs, params: { id: 'invoice-2' } },
        { ...baseInputs, userId: 'actor-b' },
        { ...baseInputs, authorizedRoles: ['teacher'] },
        {
          ...baseInputs,
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a'],
          },
        },
      ]) {
        const changedHandler = jest.fn().mockReturnValue(of({ id: 'wrong' }));
        await expect(
          lastValueFrom(
            interceptor.intercept(context(changed), {
              handle: changedHandler,
            }),
          ),
        ).rejects.toMatchObject({
          response: expect.objectContaining({
            code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
          }),
        });
        expect(changedHandler).not.toHaveBeenCalled();
      }
    });

    it('canonicalizes row-level role scope before binding the principal', async () => {
      installStatefulStore();
      const inputs: RequestInputs = {
        userId: 'role-scoped-actor',
        roleRows: [
          { role: 'teacher', organization_id: 'school-b' },
          { role: 'admin', organization_id: 'school-a' },
        ],
        authorizedRoleRows: [
          { role: 'teacher', organization_id: 'school-b' },
          { role: 'admin', organization_id: 'school-a' },
        ],
      };
      const context = (scope: RequestInputs) =>
        mockExecutionContext(
          'POST',
          { 'x-idempotency-key': 'role-scope' },
          '/api/v1/role-scoped',
          'tenant-a',
          scope,
        );

      await expect(
        lastValueFrom(
          interceptor.intercept(
            context(inputs),
            mockCallHandler({ id: 'first' }),
          ),
        ),
      ).resolves.toEqual({ id: 'first' });
      const handler = jest.fn().mockReturnValue(of({ id: 'second' }));
      await expect(
        lastValueFrom(
          interceptor.intercept(
            context({
              ...inputs,
              roleRows: [...inputs.roleRows!].reverse(),
              authorizedRoleRows: [...inputs.authorizedRoleRows!].reverse(),
            }),
            { handle: handler },
          ),
        ),
      ).resolves.toEqual({ id: 'first' });
      expect(handler).not.toHaveBeenCalled();
    });

    it('retries the atomic reservation when the key vanishes between insert and read', async () => {
      create.mockRejectedValueOnce(P2002).mockResolvedValueOnce({});
      findFirst.mockResolvedValueOnce(null);
      const result = await lastValueFrom(
        interceptor.intercept(
          mockExecutionContext('POST', { 'x-idempotency-key': 'vanished' }),
          mockCallHandler({ ok: true }),
        ),
      );
      expect(result).toEqual({ ok: true });
      expect(create).toHaveBeenCalledTimes(2);
    });

    it.each([
      pending({ userId: 'other-actor' }),
      indeterminate({ userId: 'other-actor' }),
    ])(
      'rejects a versioned %s marker bound to a different principal',
      async (response) => {
        create.mockRejectedValueOnce(P2002);
        findFirst.mockResolvedValueOnce({ response, expires_at: future() });

        await expect(
          lastValueFrom(
            interceptor.intercept(
              mockExecutionContext('POST', { 'x-idempotency-key': 'bound' }),
              mockCallHandler({ ok: true }),
            ),
          ),
        ).rejects.toMatchObject({
          response: expect.objectContaining({
            code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
          }),
        });
      },
    );

    it.each([
      ['completed', { id: 'v1-result' }],
      ['pending', { __idempotencyPending: true }],
    ])(
      'fails closed on an unexpired v1 %s row at the rollout-compatible physical key',
      async (_kind, legacyResponse) => {
        installStatefulStore([
          [
            'tenant-a:POST:/api/v1/things:rollout-key',
            { response: legacyResponse, expires_at: future() },
          ],
        ]);
        const handler = jest.fn().mockReturnValue(of({ id: 'duplicate' }));
        await expect(
          lastValueFrom(
            interceptor.intercept(
              mockExecutionContext(
                'POST',
                { 'x-idempotency-key': 'rollout-key' },
                '/api/v1/things',
                'tenant-a',
                { userId: 'actor-a', body: { amount: '1.00' } },
              ),
              { handle: handler },
            ),
          ),
        ).rejects.toMatchObject({
          response: expect.objectContaining({
            code: 'IDEMPOTENCY_LEGACY_RECORD_UNBOUND',
          }),
        });
        expect(handler).not.toHaveBeenCalled();
        expect(create.mock.calls[0][0].data.key).toBe(
          'tenant-a:POST:/api/v1/things:rollout-key',
        );
      },
    );

    it('throws 409 when a concurrent request holds the reservation', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({
        response: pending(),
        expires_at: future(),
      });
      const handleSpy = jest.fn().mockReturnValue(of({ id: 'x' }));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'busy' });

      await expect(
        lastValueFrom(interceptor.intercept(ctx, { handle: handleSpy })),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(handleSpy).not.toHaveBeenCalled();
    });

    // INV-CONC-002: this test previously asserted the OPPOSITE — that an
    // expired PENDING reservation is taken over and the handler re-run. That
    // is the defect: the 60s TTL is a lease on the caller, NOT evidence the
    // mutation did not commit (the completion write is exactly what a frozen
    // serverless instance drops), so re-running it double-applied the mutation.
    it('refuses a lapsed reservation instead of re-running the mutation', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({
        response: pending(),
        expires_at: past(),
      });
      const handleSpy = jest.fn().mockReturnValue(of({ ok: true }));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'old' });

      await expect(
        lastValueFrom(interceptor.intercept(ctx, { handle: handleSpy })),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'IDEMPOTENCY_OUTCOME_INDETERMINATE',
        }),
      });
      await flush();

      // The mutation is NOT re-executed…
      expect(handleSpy).not.toHaveBeenCalled();
      // …and the key is held for the full dedup horizon as INDETERMINATE, so
      // the expired-row reaper cannot hand the next retry a clean slate.
      expect(deleteMany).not.toHaveBeenCalled();
      const marked = updateMany.mock.calls.find(
        (c) => c[0].data?.response?.__idempotencyIndeterminate === true,
      );
      expect(marked).toBeDefined();
      expect(marked?.[0].where.response).toEqual({
        equals: pending(),
      });
      expect(
        (marked?.[0].data.expires_at as Date).getTime() - Date.now(),
      ).toBeGreaterThan(60 * 60 * 1000);
    });

    it('keeps refusing an already-INDETERMINATE key', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({
        response: indeterminate(),
        expires_at: future(),
      });
      const handleSpy = jest.fn().mockReturnValue(of({ ok: true }));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'old' });

      await expect(
        lastValueFrom(interceptor.intercept(ctx, { handle: handleSpy })),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'IDEMPOTENCY_OUTCOME_INDETERMINATE',
        }),
      });
      expect(handleSpy).not.toHaveBeenCalled();
      expect(updateMany).not.toHaveBeenCalled();
    });

    it('takes over a COMPLETED row past its 24h dedup horizon', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({
        response: { id: 'long-ago' },
        expires_at: past(),
      });
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'old' });

      const result = await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ ok: true })),
      );
      await flush();

      expect(result).toEqual({ ok: true });
      // The expired response is replaced by one exact updateMany CAS; the
      // ordinary update is only the winning request's completion write.
      expect(updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            key: '__none__:POST:/api/v1/things:old',
            expires_at: expect.any(Date),
            response: { equals: { id: 'long-ago' } },
          }),
        }),
      );
      expect(update).toHaveBeenCalled();
    });

    it('lets exactly one concurrent reader take over an expired completed row', async () => {
      const key = '__none__:POST:/api/v1/things:expired-race';
      const expired = {
        response: completed({ id: 'old' }),
        expires_at: past(),
      };
      const store = installStatefulStore([[key, expired]]);
      let initialReads = 0;
      let releaseReaders: (() => void) | undefined;
      const bothRead = new Promise<void>((resolve) => {
        releaseReaders = resolve;
      });
      findFirst.mockImplementation(
        async ({ where }: { where: { key: string } }) => {
          const row = store.get(where.key) ?? null;
          if (where.key === key && initialReads < 2 && row) {
            const snapshot = { ...row };
            initialReads += 1;
            if (initialReads === 2) releaseReaders?.();
            else await bothRead;
            return snapshot;
          }
          return row;
        },
      );
      let casWins = 0;
      updateMany.mockImplementation(
        ({
          where,
          data,
        }: {
          where: {
            key: string;
            expires_at?: Date;
            response?: { equals: unknown };
          };
          data: StoredRow;
        }) => {
          const row = store.get(where.key);
          const matches =
            !!row &&
            row.expires_at.getTime() === where.expires_at?.getTime() &&
            JSON.stringify(row.response) ===
              JSON.stringify(where.response?.equals);
          if (!matches) return Promise.resolve({ count: 0 });
          casWins += 1;
          store.set(where.key, { ...row, ...data });
          return Promise.resolve({ count: 1 });
        },
      );
      const firstHandler = jest.fn().mockReturnValue(of({ winner: 'first' }));
      const secondHandler = jest.fn().mockReturnValue(of({ winner: 'second' }));
      const context = () =>
        mockExecutionContext('POST', {
          'x-idempotency-key': 'expired-race',
        });

      const outcomes = await Promise.allSettled([
        lastValueFrom(
          interceptor.intercept(context(), { handle: firstHandler }),
        ),
        lastValueFrom(
          interceptor.intercept(context(), { handle: secondHandler }),
        ),
      ]);

      expect(casWins).toBe(1);
      expect(
        firstHandler.mock.calls.length + secondHandler.mock.calls.length,
      ).toBe(1);
      expect(findFirst.mock.calls.length).toBeGreaterThanOrEqual(3);
      expect(
        outcomes.filter((outcome) => outcome.status === 'fulfilled'),
      ).toHaveLength(1);
    });

    // INV-CONC-002: the completion write must be durable BEFORE the response
    // reaches the client — un-awaited it is dropped by a serverless freeze.
    it('persists the completion BEFORE emitting the response', async () => {
      const order: string[] = [];
      update.mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 5));
        order.push('completed');
        return {};
      });
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'seq' });

      await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ ok: true })),
      );
      order.push('responded');

      expect(order).toEqual(['completed', 'responded']);
    });

    it('does not acknowledge success or release the claim when completion persistence fails', async () => {
      update.mockRejectedValueOnce(new Error('idempotency store unavailable'));
      const handleSpy = jest.fn().mockReturnValue(of({ effect: 'committed' }));
      const ctx = mockExecutionContext('POST', {
        'x-idempotency-key': 'completion-failure',
      });

      let failure: unknown;
      try {
        await lastValueFrom(interceptor.intercept(ctx, { handle: handleSpy }));
      } catch (error) {
        failure = error;
      }

      expect(failure).toBeInstanceOf(ServiceUnavailableException);
      expect((failure as ServiceUnavailableException).getResponse()).toEqual({
        code: 'IDEMPOTENCY_COMPLETION_FAILED',
        message:
          'The request outcome could not be recorded. Confirm its status before retrying.',
      });
      expect(handleSpy).toHaveBeenCalledTimes(1);
      // The mutation ran, so deleting PENDING here would let the same key apply
      // it again. A generic handler failure is ambiguous for the same reason.
      expect(deleteMany).not.toHaveBeenCalled();
    });

    it('holds a new PENDING reservation for the full deduplication horizon', async () => {
      const before = Date.now();
      const ctx = mockExecutionContext('POST', {
        'x-idempotency-key': 'long-running',
      });

      await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ ok: true })),
      );

      const pendingExpiry = create.mock.calls[0][0].data.expires_at as Date;
      expect(pendingExpiry.getTime() - before).toBeGreaterThanOrEqual(
        23 * 60 * 60 * 1000,
      );
    });

    it('marks an ambiguous handler error BEFORE returning it to the client', async () => {
      const order: string[] = [];
      updateMany.mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 5));
        order.push('indeterminate');
        return { count: 1 };
      });
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'seq2' });

      await expect(
        lastValueFrom(
          interceptor.intercept(ctx, {
            handle: () => throwError(() => new Error('mutation blew up')),
          }),
        ),
      ).rejects.toThrow('mutation blew up');
      order.push('errored');

      expect(order).toEqual(['indeterminate', 'errored']);
      expect(deleteMany).not.toHaveBeenCalled();
    });

    it('treats a completed null response as a hit (does not re-run)', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({
        response: completed(null),
        expires_at: future(),
      });
      const handleSpy = jest.fn().mockReturnValue(of({ id: 'x' }));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'n' });

      const result = await lastValueFrom(
        interceptor.intercept(ctx, { handle: handleSpy }),
      );

      expect(result).toBeNull();
      expect(handleSpy).not.toHaveBeenCalled();
    });

    it('lets different keys execute independently', async () => {
      const r1 = await lastValueFrom(
        interceptor.intercept(
          mockExecutionContext('POST', { 'x-idempotency-key': 'a' }),
          mockCallHandler({ key: 'a' }),
        ),
      );
      const r2 = await lastValueFrom(
        interceptor.intercept(
          mockExecutionContext('POST', { 'x-idempotency-key': 'b' }),
          mockCallHandler({ key: 'b' }),
        ),
      );
      expect(r1).toEqual({ key: 'a' });
      expect(r2).toEqual({ key: 'b' });
    });

    it('stores an explicit completed envelope when the handler returns undefined', async () => {
      const ctx = mockExecutionContext('DELETE', {
        'x-idempotency-key': 'void',
      });
      await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler(undefined)),
      );
      await flush();
      const completeCall = update.mock.calls.find(
        (c) => c[0].data?.response?.__idempotencyCompleted === true,
      );
      expect(completeCall).toBeDefined();
      expect(completeCall?.[0].data.response).toMatchObject({
        response: null,
        responseWasUndefined: true,
      });
    });
  });

  describe('tenant isolation (R7-01)', () => {
    it('namespaces the stored key with the caller tenant_id from the JWT', async () => {
      const ctx = mockExecutionContext(
        'POST',
        { 'x-idempotency-key': 'invoice-123' },
        '/api/v1/invoices',
        'tenant-a',
      );
      await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ id: 'inv-a' })),
      );
      await flush();
      const reserveArg = create.mock.calls[0][0];
      expect(reserveArg.data).toMatchObject({
        key: 'tenant-a:POST:/api/v1/invoices:invoice-123',
        tenant_id: 'tenant-a',
      });
      // Completion update targets the same namespaced key.
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { key: 'tenant-a:POST:/api/v1/invoices:invoice-123' },
        }),
      );
    });

    it('does NOT leak tenant A response to tenant B for the same client key', async () => {
      // Stateful in-memory store that ENFORCES the unique-key primary key, so a
      // colliding (non-namespaced) key would make B see A's row — the exact
      // cross-tenant disclosure this fix prevents. The test fails if the key is
      // not tenant-namespaced.
      const store = new Map<string, { response: unknown; expires_at: Date }>();
      create.mockImplementation(({ data }) => {
        if (store.has(data.key)) return Promise.reject(P2002);
        store.set(data.key, {
          response: data.response,
          expires_at: data.expires_at,
        });
        return Promise.resolve({});
      });
      findFirst.mockImplementation(({ where }) =>
        Promise.resolve(store.get(where.key) ?? null),
      );
      update.mockImplementation(({ where, data }) => {
        const row = store.get(where.key) ?? {
          response: null,
          expires_at: new Date(),
        };
        store.set(where.key, { ...row, ...data });
        return Promise.resolve({});
      });

      // Tenant A reserves + completes `invoice-123` with a private body.
      const aResult = await lastValueFrom(
        interceptor.intercept(
          mockExecutionContext(
            'POST',
            { 'x-idempotency-key': 'invoice-123' },
            '/api/v1/invoices',
            'tenant-a',
          ),
          mockCallHandler({ id: 'A-secret' }),
        ),
      );
      await flush();
      expect(aResult).toEqual({ id: 'A-secret' });

      // Tenant B sends the SAME header value. With namespaced keys, B reserves a
      // DIFFERENT row, runs its own handler, and never sees A's cached body.
      const bHandler = jest.fn().mockReturnValue(of({ id: 'B-own' }));
      const bResult = await lastValueFrom(
        interceptor.intercept(
          mockExecutionContext(
            'POST',
            { 'x-idempotency-key': 'invoice-123' },
            '/api/v1/invoices',
            'tenant-b',
          ),
          { handle: bHandler },
        ),
      );
      await flush();

      expect(bResult).toEqual({ id: 'B-own' });
      expect(bResult).not.toEqual({ id: 'A-secret' }); // no cross-tenant leak
      expect(bHandler).toHaveBeenCalled(); // B's mutation was NOT silently skipped
      // Two distinct namespaced rows exist.
      expect([...store.keys()].sort()).toEqual([
        'tenant-a:POST:/api/v1/invoices:invoice-123',
        'tenant-b:POST:/api/v1/invoices:invoice-123',
      ]);
    });

    it('same tenant + same key still de-dupes (cache hit, handler skipped)', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({
        response: completed({ id: 'cached' }, AUTH_USER),
        expires_at: future(),
      });
      const handleSpy = jest.fn().mockReturnValue(of({ id: 'fresh' }));
      const ctx = mockExecutionContext(
        'POST',
        { 'x-idempotency-key': 'invoice-123' },
        '/api/v1/invoices',
        'tenant-a',
      );

      const result = await lastValueFrom(
        interceptor.intercept(ctx, { handle: handleSpy }),
      );

      expect(result).toEqual({ id: 'cached' });
      expect(handleSpy).not.toHaveBeenCalled();
      // The lookup/insert used the tenant-namespaced key, not the raw header.
      expect(create.mock.calls[0][0].data.key).toBe(
        'tenant-a:POST:/api/v1/invoices:invoice-123',
      );
    });

    it('persists tenant_id when taking over a lapsed COMPLETED row', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({
        response: { id: 'long-ago' },
        expires_at: past(),
      });
      const ctx = mockExecutionContext(
        'POST',
        { 'x-idempotency-key': 'invoice-123' },
        '/api/v1/invoices',
        'tenant-a',
      );

      await lastValueFrom(
        interceptor.intercept(ctx, mockCallHandler({ ok: 1 })),
      );
      await flush();

      const takeover = updateMany.mock.calls.find(
        (c) =>
          c[0].where.key === 'tenant-a:POST:/api/v1/invoices:invoice-123' &&
          c[0].data.tenant_id,
      );
      expect(takeover?.[0].data.tenant_id).toBe('tenant-a');
    });
  });

  describe('ambiguous handler error retention', () => {
    const errorHandler = (): CallHandler => ({
      handle: () => throwError(() => new Error('mutation blew up')),
    });

    it('promotes PENDING to INDETERMINATE when the handler throws', async () => {
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'boom' });
      await expect(
        lastValueFrom(interceptor.intercept(ctx, errorHandler())),
      ).rejects.toThrow('mutation blew up');
      await flush();

      expect(updateMany).toHaveBeenCalledWith({
        where: {
          key: '__none__:POST:/api/v1/things:boom',
          response: { equals: pending() },
        },
        data: expect.objectContaining({
          response: indeterminate(),
          status_code: 409,
        }),
      });
      expect(deleteMany).not.toHaveBeenCalled();
      expect(update).not.toHaveBeenCalled();
    });

    it('refuses a retry because a generic throw cannot prove the effect rolled back', async () => {
      const store = new Map<string, { response: unknown; expires_at: Date }>();
      create.mockImplementation(({ data }) => {
        if (store.has(data.key)) return Promise.reject(P2002);
        store.set(data.key, {
          response: data.response,
          expires_at: data.expires_at,
        });
        return Promise.resolve({});
      });
      findFirst.mockImplementation(({ where }) =>
        Promise.resolve(store.get(where.key) ?? null),
      );
      updateMany.mockImplementation(({ where, data }) => {
        const row = store.get(where.key);
        if (
          !row ||
          JSON.stringify(row.response) !== JSON.stringify(where.response.equals)
        ) {
          return Promise.resolve({ count: 0 });
        }
        store.set(where.key, { ...row, ...data });
        return Promise.resolve({ count: 1 });
      });
      update.mockImplementation(({ where, data }) => {
        const row = store.get(where.key) ?? {
          response: null,
          expires_at: new Date(),
        };
        store.set(where.key, { ...row, ...data });
        return Promise.resolve({});
      });

      const ctx = () =>
        mockExecutionContext('POST', { 'x-idempotency-key': 'retry-me' });

      // First attempt fails.
      await expect(
        lastValueFrom(interceptor.intercept(ctx(), errorHandler())),
      ).rejects.toThrow('mutation blew up');
      await flush();
      expect(
        store.get('__none__:POST:/api/v1/things:retry-me')?.response,
      ).toEqual(indeterminate());

      const retryHandler = jest.fn().mockReturnValue(of({ ok: true }));
      await expect(
        lastValueFrom(interceptor.intercept(ctx(), { handle: retryHandler })),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'IDEMPOTENCY_OUTCOME_INDETERMINATE',
        }),
      });
      expect(retryHandler).not.toHaveBeenCalled();
    });
  });

  describe('proven no-effect release', () => {
    const KEY = '__none__:POST:/api/v1/things:rolled-back';
    const rolledBack = () =>
      new ProvenNoEffectConflict(
        'ATTENDANCE.REGISTER.NOT_SAVED_RETRYABLE',
        'Attendance register changed concurrently; retry the request',
      );

    // Mirrors the reserve / complete / release compare-and-set of the real table.
    const installReleasableStore = () => {
      const store = new Map<string, { response: unknown; expires_at: Date }>();
      const matchesPending = (
        row: { response: unknown } | undefined,
        expected: unknown,
      ) => !!row && JSON.stringify(row.response) === JSON.stringify(expected);
      create.mockImplementation(({ data }) => {
        if (store.has(data.key)) return Promise.reject(P2002);
        store.set(data.key, {
          response: data.response,
          expires_at: data.expires_at,
        });
        return Promise.resolve({});
      });
      findFirst.mockImplementation(({ where }) =>
        Promise.resolve(store.get(where.key) ?? null),
      );
      updateMany.mockImplementation(({ where, data }) => {
        const row = store.get(where.key);
        if (!matchesPending(row, where.response.equals)) {
          return Promise.resolve({ count: 0 });
        }
        store.set(where.key, { ...row!, ...data });
        return Promise.resolve({ count: 1 });
      });
      deleteMany.mockImplementation(({ where }) => {
        const row = store.get(where.key);
        if (!matchesPending(row, where.response.equals)) {
          return Promise.resolve({ count: 0 });
        }
        store.delete(where.key);
        return Promise.resolve({ count: 1 });
      });
      update.mockImplementation(({ where, data }) => {
        const row = store.get(where.key) ?? {
          response: null,
          expires_at: new Date(),
        };
        store.set(where.key, { ...row, ...data });
        return Promise.resolve({});
      });
      return store;
    };

    const keyedContext = () =>
      mockExecutionContext('POST', { 'x-idempotency-key': 'rolled-back' });

    it('releases the reservation so the same key executes again', async () => {
      const store = installReleasableStore();
      const failing = jest.fn().mockReturnValue(throwError(() => rolledBack()));
      await expect(
        lastValueFrom(
          interceptor.intercept(keyedContext(), { handle: failing }),
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      await flush();

      expect(deleteMany).toHaveBeenCalledWith({
        where: { key: KEY, response: { equals: pending() } },
      });
      expect(store.has(KEY)).toBe(false);
      expect(updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ response: indeterminate() }),
        }),
      );

      const retry = jest.fn().mockReturnValue(of({ ok: true }));
      await expect(
        lastValueFrom(interceptor.intercept(keyedContext(), { handle: retry })),
      ).resolves.toEqual({ ok: true });
      expect(retry).toHaveBeenCalledTimes(1);
      expect(store.get(KEY)?.response).toEqual(completed({ ok: true }));
    });

    it('falls back to INDETERMINATE when the release write fails', async () => {
      installReleasableStore();
      deleteMany.mockRejectedValueOnce(new Error('db down'));
      const failing = jest.fn().mockReturnValue(throwError(() => rolledBack()));
      await expect(
        lastValueFrom(
          interceptor.intercept(keyedContext(), { handle: failing }),
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      await flush();

      expect(updateMany).toHaveBeenCalledWith({
        where: { key: KEY, response: { equals: pending() } },
        data: expect.objectContaining({
          response: indeterminate(),
          status_code: 409,
        }),
      });
    });
  });

  describe('storage failure safety', () => {
    it('fails closed before the handler when the reservation insert fails', async () => {
      create.mockRejectedValueOnce(new Error('db down'));
      const handleSpy = jest.fn().mockReturnValue(of({ ok: true }));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'e' });
      await expect(
        lastValueFrom(interceptor.intercept(ctx, { handle: handleSpy })),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'IDEMPOTENCY_STORAGE_UNAVAILABLE',
        }),
      });
      expect(handleSpy).not.toHaveBeenCalled();
    });

    it('fails closed before the handler when inspecting the existing key fails', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockRejectedValueOnce(new Error('inspect fail'));
      const handleSpy = jest.fn().mockReturnValue(of({ ok: true }));
      const ctx = mockExecutionContext('POST', { 'x-idempotency-key': 'i' });
      await expect(
        lastValueFrom(interceptor.intercept(ctx, { handle: handleSpy })),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'IDEMPOTENCY_STORAGE_UNAVAILABLE',
        }),
      });
      expect(handleSpy).not.toHaveBeenCalled();
    });

    it('fails closed after repeated expired-row CAS losses', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValue({
        response: { id: 'expired-legacy' },
        expires_at: past(),
      });
      updateMany.mockResolvedValue({ count: 0 });
      const handleSpy = jest.fn().mockReturnValue(of({ ok: true }));

      await expect(
        lastValueFrom(
          interceptor.intercept(
            mockExecutionContext('POST', { 'x-idempotency-key': 'cas-loss' }),
            { handle: handleSpy },
          ),
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'IDEMPOTENCY_STORAGE_UNAVAILABLE',
        }),
      });
      expect(handleSpy).not.toHaveBeenCalled();
      expect(updateMany).toHaveBeenCalledTimes(3);
    });

    it('continues to fail closed when marking a lapsed reservation fails', async () => {
      create.mockRejectedValueOnce(P2002);
      findFirst.mockResolvedValueOnce({
        response: pending(),
        expires_at: past(),
      });
      updateMany.mockRejectedValueOnce(new Error('mark unavailable'));

      await expect(
        lastValueFrom(
          interceptor.intercept(
            mockExecutionContext('POST', { 'x-idempotency-key': 'mark-fail' }),
            mockCallHandler({ ok: true }),
          ),
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'IDEMPOTENCY_OUTCOME_INDETERMINATE',
        }),
      });
    });
  });
});

/**
 * Feature 40 D4 anchors (features/feature-40-ux-accessibility.md, Test
 * Coverage Map rows marked D4). Per the Anchor scope notes these prove only
 * the server-supplied facet: a confirmation bound to one amount and subject
 * cannot commit another, and a replayed 50-learner bulk commit applies once.
 * The keyboard, device and teacher-session facets are the D3 cases and the
 * Definition of Done items; a passing case here never closes them.
 */
describe('BPA-UX-ACCESSIBILITY D4', () => {
  type Row = { response: unknown; expires_at: Date };
  const TENANT = '11111111-1111-4111-8111-111111111111';

  const buildHarness = () => {
    const store = new Map<string, Row>();
    const prisma = {
      idempotency_keys: {
        create: jest.fn(({ data }: { data: Row & { key: string } }) => {
          if (store.has(data.key)) {
            return Promise.reject(
              Object.assign(new Error('unique'), { code: 'P2002' }),
            );
          }
          store.set(data.key, {
            response: data.response,
            expires_at: data.expires_at,
          });
          return Promise.resolve({});
        }),
        findFirst: jest.fn(({ where }: { where: { key: string } }) =>
          Promise.resolve(store.get(where.key) ?? null),
        ),
        update: jest.fn(
          ({ where, data }: { where: { key: string }; data: Row }) => {
            const row = store.get(where.key);
            if (!row) return Promise.reject(new Error('missing row'));
            store.set(where.key, { ...row, ...data });
            return Promise.resolve({});
          },
        ),
        updateMany: jest.fn(
          ({
            where,
            data,
          }: {
            where: { key: string; response?: { equals: unknown } };
            data: Row;
          }) => {
            const row = store.get(where.key);
            if (
              !row ||
              (where.response !== undefined &&
                JSON.stringify(row.response) !==
                  JSON.stringify(where.response.equals))
            ) {
              return Promise.resolve({ count: 0 });
            }
            store.set(where.key, { ...row, ...data });
            return Promise.resolve({ count: 1 });
          },
        ),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    } as unknown as PrismaService;
    return { store, interceptor: new IdempotencyInterceptor(prisma) };
  };

  const handlerFn = function commit() {};
  class CommitController {}

  const context = (path: string, key: string, body: unknown) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          headers: { 'idempotency-key': key },
          path,
          user: { sub: 'teacher-1', tenant_id: TENANT },
          body,
          query: {},
          params: {},
        }),
      }),
      getHandler: () => handlerFn,
      getClass: () => CommitController,
    }) as unknown as ExecutionContext;

  const run = (
    interceptor: IdempotencyInterceptor,
    ctx: ExecutionContext,
    handler: () => unknown,
  ) =>
    lastValueFrom(
      interceptor.intercept(ctx, {
        // defer: the handler runs only when the interceptor subscribes, as a
        // real route handler does, so a cached replay never invokes it.
        handle: () => defer(() => of(handler())),
      } as CallHandler),
    );

  const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

  const storedFingerprint = (store: Map<string, Row>, key: string) => {
    const row = [...store.entries()].find(([k]) => k.endsWith(`:${key}`));
    return (row?.[1].response as { requestFingerprint?: string } | undefined)
      ?.requestFingerprint;
  };

  it('BP-UX-EFFECT-CONFIRMATION-AC-001: stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible', async () => {
    const { store, interceptor } = buildHarness();
    const path = '/api/v1/finance/invoices/inv-1/payments';
    const shown: UxEffectSubject = {
      subject_id: 'inv-1',
      amount_minor: '150000',
      currency: 'KES',
      effect_kind: 'PAYMENT.RECORD',
      resource_version: '2026-11-12T08:00:00.000Z',
    };
    const otherAmount: UxEffectSubject = { ...shown, amount_minor: '250000' };
    const otherSubject: UxEffectSubject = { ...shown, subject_id: 'inv-2' };
    const digestShown = computeEffectDigest(shown);
    const digestOtherAmount = computeEffectDigest(otherAmount);
    const digestOtherSubject = computeEffectDigest(otherSubject);
    expect(new Set([digestShown, digestOtherAmount, digestOtherSubject]).size).toBe(3);

    // Server-side effect ledger: the handler recomputes the digest from
    // CURRENT state inside its transaction and commits only on a match.
    let serverState: UxEffectSubject = shown;
    const effects: string[] = [];
    const commit = (body: { confirmed_effect_digest?: string | null }) => () => {
      const digest = assertConfirmationFresh({
        confirmed_effect_digest: body.confirmed_effect_digest,
        current: serverState,
        authority_rechecked_in_transaction: true,
      });
      effects.push(digest);
      return { payment_id: `pay-${effects.length}`, effect_digest: digest };
    };

    // 1. The confirmation issued for the shown amount and subject commits once.
    const firstBody = { amount_minor: '150000', confirmed_effect_digest: digestShown };
    const first = await run(interceptor, context(path, 'pay-key-1', firstBody), commit(firstBody));
    expect(first).toEqual({ payment_id: 'pay-1', effect_digest: digestShown });
    expect(effects).toHaveLength(1);

    // The confirmed digest is its own facet of the semantic request digest,
    // not merely an incidental body byte.
    const facetInput = semanticRequestInput(firstBody, {}, {});
    expect(facetInput[CONFIRMED_EFFECT_FACET]).toEqual({
      v: 1,
      confirmed_effect_digest: digestShown,
    });
    expect(storedFingerprint(store, 'pay-key-1')).toBe(
      idempotencyFingerprint('brightpath-idempotency-request-v2', facetInput),
    );
    expect(storedFingerprint(store, 'pay-key-1')).not.toBe(
      idempotencyFingerprint('brightpath-idempotency-request-v2', {
        body: firstBody,
        query: {},
        params: {},
      }),
    );
    // A body without the field keeps the pre-existing input byte-for-byte.
    expect(semanticRequestInput({ a: 1 }, {}, {})).toEqual({
      body: { a: 1 },
      query: {},
      params: {},
    });
    expect(confirmedEffectFacetOf({ confirmed_effect_digest: null })).toEqual({
      v: 1,
      confirmed_effect_digest: null,
    });

    // 2. Replaying the key with a confirmation for ANOTHER amount or subject
    //    is a request mismatch: 409, the handler never runs, no new effect,
    //    and the cached first response is not served as if it confirmed it.
    for (const digest of [digestOtherAmount, digestOtherSubject]) {
      const staleBody = { amount_minor: '150000', confirmed_effect_digest: digest };
      const handler = jest.fn(commit(staleBody));
      await expect(
        run(interceptor, context(path, 'pay-key-1', staleBody), handler),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        }),
      });
      await expect(
        run(interceptor, context(path, 'pay-key-1', staleBody), handler),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(handler).not.toHaveBeenCalled();
    }
    expect(effects).toHaveLength(1);

    // 3. A confirmation that went stale (server amount changed after the
    //    preview) cannot commit under a NEW key either: 409
    //    UX.CONFIRMATION.STALE, no effect.
    serverState = otherAmount;
    const staleFresh = { amount_minor: '150000', confirmed_effect_digest: digestShown };
    await expect(
      run(interceptor, context(path, 'pay-key-2', staleFresh), commit(staleFresh)),
    ).rejects.toMatchObject({ code: 'UX.CONFIRMATION.STALE', status: 409 });
    expect(effects).toHaveLength(1);

    // 4. Local biometrics or a generic modal label never grants backend
    //    authority: with no matching digest the server check refuses.
    for (const source of UX_NON_AUTHORITATIVE_CONFIRMATION_SOURCES) {
      expect(confirmationSourceGrantsAuthority(source)).toBe(false);
    }
    const biometricOnly = {
      amount_minor: '250000',
      confirmation_source: 'LOCAL_BIOMETRIC',
      confirmed_effect_digest: null,
    };
    await expect(
      run(interceptor, context(path, 'pay-key-3', biometricOnly), commit(biometricOnly)),
    ).rejects.toMatchObject({ code: 'UX.CONFIRMATION.STALE' });
    expect(effects).toHaveLength(1);

    // 5. The exact-literal destructive check is a plain-text verdict that a
    //    keyboard alone can satisfy (no pointer, gesture or timing input);
    //    near misses fail. Keyboard reachability itself is the D3 case.
    expect(exactLiteralConfirmed('ADM-0042', 'ADM-0042')).toBe(true);
    expect(exactLiteralConfirmed('ADM-0042', 'adm-0042')).toBe(false);
    expect(exactLiteralConfirmed('ADM-0042', ' ADM-0042')).toBe(false);
    expect(exactLiteralConfirmed('', '')).toBe(false);
  });

  it('BP-UX-ATTENDANCE-RESEARCH-AC-001: independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift', async () => {
    const { interceptor } = buildHarness();
    const path = '/api/v1/attendance/sessions/sess-1/commit';
    const roster = Array.from({ length: 50 }, (_, i) => ({
      learner_id: `learner-${String(i + 1).padStart(2, '0')}`,
      status: i % 7 === 0 ? 'ABSENT' : 'PRESENT',
    }));
    const subject: UxEffectSubject = {
      subject_id: 'sess-1',
      amount_minor: null,
      currency: null,
      effect_kind: 'ATTENDANCE.REGISTER.COMMIT',
      resource_version: 'roster-v7',
    };
    const body = {
      session_id: 'sess-1',
      marks: roster,
      confirmed_effect_digest: computeEffectDigest(subject),
    };

    // Durable effect ledger keyed by learner: a second apply would be a
    // duplicate mark (the defect a constrained-network retry must not cause).
    const applied = new Map<string, string>();
    let applications = 0;
    const handler = jest.fn(() => {
      for (const mark of body.marks) {
        if (applied.has(mark.learner_id)) throw new Error('duplicate mark');
        applied.set(mark.learner_id, mark.status);
        applications += 1;
      }
      return { session_id: 'sess-1', committed: body.marks.length };
    });

    const first = await run(interceptor, context(path, 'register-1', body), handler);
    expect(first).toEqual({ session_id: 'sess-1', committed: 50 });

    // A slow-network client retries the same bulk confirmation three times.
    for (let retry = 0; retry < 3; retry += 1) {
      const replay = await run(
        interceptor,
        context(path, 'register-1', clone(body)),
        handler,
      );
      expect(replay).toEqual(first);
    }
    expect(handler).toHaveBeenCalledTimes(1);
    expect(applications).toBe(50);
    expect(applied.size).toBe(50);

    // Roster drift: one learner's mark changed, or the roster version the
    // teacher confirmed moved, under the same key -> conflict, never a replay
    // of the earlier register and never a second apply.
    const drifted = clone(body);
    drifted.marks[3] = { ...drifted.marks[3], status: 'LATE' };
    const reconfirmed = {
      ...clone(body),
      confirmed_effect_digest: computeEffectDigest({
        ...subject,
        resource_version: 'roster-v8',
      }),
    };
    for (const changed of [drifted, reconfirmed]) {
      await expect(
        run(interceptor, context(path, 'register-1', changed), handler),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        }),
      });
    }
    expect(handler).toHaveBeenCalledTimes(1);
    expect(applications).toBe(50);
  });
});
