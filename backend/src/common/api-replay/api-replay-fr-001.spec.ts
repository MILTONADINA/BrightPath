import { Reflector } from '@nestjs/core';
// @nestjs/swagger 11.4 exports no deep subpath; this is its DECORATORS.API_EXTENSION key.
const DECORATORS = { API_EXTENSION: 'swagger/apiExtension' } as const;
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
  ])(
    'BP-BLUEPRINT-0391-001 FR-001 refuses a missing %s before any write',
    async (_label, over) => {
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
    },
  );

  it('BP-BLUEPRINT-0391-001 FR-001 refuses a replace operation that binds no base versions', async () => {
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

  it('BP-BLUEPRINT-0391-001 FR-001 the decorator records the declaration, bypasses the method-keyed interceptor and publishes the OpenAPI extension', () => {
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

// The sync intent routes' replay declaration (feature 57 routes, feature 56
// semantics) is proved in backend/src/sync/sync-intent-replay-policy.spec.ts.
