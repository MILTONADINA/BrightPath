import { Reflector } from '@nestjs/core';
import { DECORATORS } from '@nestjs/swagger/dist/constants';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { SKIP_IDEMPOTENCY_KEY } from '../skip-idempotency.decorator';
import { runApiReplayIntent } from './api-replay-intent-transaction.helper';
import {
  API_REPLAY_OPENAPI_EXTENSION,
  API_REPLAY_POLICY_KEY,
  ApiReplayPolicy,
  resolveApiReplayPolicy,
} from './api-replay-policy.decorator';
import { businessEffect, FakeReplayDb } from './api-replay.spec-helper';
import {
  API_REPLAY_BASE_ABSENT,
  apiReplayBinding,
  apiReplayRequestPolicy,
} from './api-replay-dispatch.helper';
import {
  API_REPLAY_PARAM_POLICY_KEY,
  resolveApiReplayParamPolicy,
} from './api-replay-policy.decorator';
import { SyncController } from '../../sync/sync.controller';
import {
  SYNC_PUSH_CATALOGUE_PLACEHOLDERS,
  SYNC_PUSH_REPLAY_DISABLED,
} from '../../sync/sync-push-replay-policy.helper';
import { request as replayRequest } from './api-replay-dispatch.spec-helper';

const cfg = { maxReplayWindowMs: 86_400_000, retentionMs: 172_800_000 };
const full = {
  tenantId: 't',
  organizationId: 'o',
  intentId: 'i',
  idempotencyKey: 'k',
  semanticDigest: 'd',
  baseVersions: {},
};

class Probe {
  @ApiReplayPolicy({
    catalogueOperationId: 'TEST.REPLACE',
    semantic: 'AGGREGATE_REPLACE',
    schoolScoped: true,
    digestVersion: 2,
  })
  handler(): void {}
}

describe('FR-001 every effectful operation declares its whole identity or is not admitted', () => {
  it.each([
    ['intent_id', { intentId: '' }],
    ['idempotency key', { idempotencyKey: ' ' }],
    ['tenant', { tenantId: '' }],
    ['school for a school-scoped operation', { organizationId: null }],
  ])('refuses a missing %s before any write', async (_label, over) => {
    const db = new FakeReplayDb();
    const policy = resolveApiReplayPolicy({
      catalogueOperationId: 'TEST.CREATE',
      semantic: 'CREATE',
      schoolScoped: true,
      digestVersion: 1,
    });
    const err = await runApiReplayIntent(
      db as never,
      cfg,
      policy,
      { ...full, ...over },
      businessEffect('t', 'i'),
    ).catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED,
    );
    expect(db.rows.size).toBe(0);
  });

  it('refuses a replace operation that binds no base versions', async () => {
    const policy = resolveApiReplayPolicy({
      catalogueOperationId: 'TEST.REPLACE',
      semantic: 'AGGREGATE_REPLACE',
      schoolScoped: false,
      digestVersion: 1,
    });
    const err = await runApiReplayIntent(
      new FakeReplayDb() as never,
      cfg,
      policy,
      full,
      businessEffect('t', 'i'),
    ).catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED,
    );
  });

  it('the decorator records the declaration, bypasses the method-keyed interceptor and publishes the OpenAPI extension', () => {
    const reflector = new Reflector();
    const handler = Probe.prototype.handler;
    expect(reflector.get(API_REPLAY_POLICY_KEY, handler)).toEqual({
      catalogueOperationId: 'TEST.REPLACE',
      semantic: 'AGGREGATE_REPLACE',
      schoolScoped: true,
      digestVersion: 2,
      clientPolicy: 'AFTER_REFRESH',
    });
    expect(reflector.get(SKIP_IDEMPOTENCY_KEY, handler)).toBe(true);
    const ext = Reflect.getMetadata(
      DECORATORS.API_EXTENSION,
      handler,
    ) as Record<string, unknown>;
    expect(ext[API_REPLAY_OPENAPI_EXTENSION]).toEqual({
      catalogue_operation_id: 'TEST.REPLACE',
      replay_semantic: 'AGGREGATE_REPLACE',
      client_replay_policy: 'AFTER_REFRESH',
      digest_version: 2,
      school_scoped: true,
    });
  });
});

describe('FR-001 the sync push route declares its whole identity per operation', () => {
  const reflector = new Reflector();
  const declared = reflector.get(
    API_REPLAY_PARAM_POLICY_KEY,
    SyncController.prototype.syncTable,
  );
  const syncReq = (table: string, body: Record<string, unknown> = {}) =>
    replayRequest({
      params: { table },
      body: {
        intent_id: '33333333-3333-4333-8333-333333333333',
        id: '44444444-4444-4444-8444-444444444444',
        ...body,
      },
    } as never);

  it('POST /sync/:table is a declared effectful route that bypasses the method-keyed interceptor', () => {
    expect(declared).toBeDefined();
    expect(declared.param).toBe('table');
    expect(
      reflector.get(SKIP_IDEMPOTENCY_KEY, SyncController.prototype.syncTable),
    ).toBe(true);
  });

  it('each declared table binds its catalogue id, intent, key, digest, tenant and base versions', () => {
    for (const [table, operationId] of Object.entries(
      SYNC_PUSH_CATALOGUE_PLACEHOLDERS,
    )) {
      const req = syncReq(table);
      const policy = apiReplayRequestPolicy(req, declared);
      expect(policy.catalogueOperationId).toBe(operationId);
      const binding = apiReplayBinding(req, policy);
      expect(binding).toMatchObject({
        idempotencyKey: 'key-0001',
        intentId: '33333333-3333-4333-8333-333333333333',
        organizationId: null,
      });
      expect(binding.semanticDigest).toMatch(/.+/);
      expect(binding.baseVersions).toEqual({});
    }
  });

  it('a table that cannot declare its contract is not admitted (refused before any write)', () => {
    for (const table of Object.keys(SYNC_PUSH_REPLAY_DISABLED)) {
      let code: string | undefined;
      try {
        apiReplayRequestPolicy(syncReq(table), declared);
      } catch (e) {
        code = (e as DomainException).code;
      }
      expect(code).toBe(ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED);
    }
  });

  it('a declared base-version field is bound, and an absent one is bound as ABSENT', () => {
    const policy = resolveApiReplayParamPolicy({
      param: 'table',
      operations: {
        t: {
          catalogueOperationId: 'TEST.REPLACE',
          semantic: 'AGGREGATE_REPLACE',
          schoolScoped: false,
          digestVersion: 1,
          baseVersionFields: ['_base_updated_at'],
        },
      },
    }).operations.t;
    const withBase = apiReplayBinding(
      syncReq('t', { _base_updated_at: '2026-11-01T00:00:00.000Z' }),
      policy,
    );
    expect(withBase.baseVersions).toEqual({
      _base_updated_at: '2026-11-01T00:00:00.000Z',
    });
    const fresh = apiReplayBinding(syncReq('t'), policy);
    expect(fresh.baseVersions).toEqual({
      _base_updated_at: API_REPLAY_BASE_ABSENT,
    });
  });

  it('a per-parameter declaration without a parameter name is rejected at declaration time', () => {
    expect(() =>
      resolveApiReplayParamPolicy({ param: ' ', operations: {} }),
    ).toThrow();
  });
});
