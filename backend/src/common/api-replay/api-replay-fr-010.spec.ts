import {
  GatewayTimeoutException,
  BadGatewayException,
  BadRequestException,
} from '@nestjs/common';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  API_REPLAY_CAPABILITY_GRANTS,
  holdsApiReplayCapability,
} from './api-replay.capabilities';
import { ApiReplayReconciliationService } from './api-replay-reconciliation.service';
import {
  decodeApiReplayCursor,
  encodeApiReplayCursor,
} from './api-replay-reconciliation-read.helper';
import {
  isPossibleEffectTimeout,
  mapPossibleEffectTimeout,
} from './api-replay-timeout.helper';
import { DECORATORS } from '@nestjs/swagger/dist/constants';
import { API_REPLAY_OPENAPI_EXTENSION } from './api-replay-policy.decorator';
import { SyncController } from '../../sync/sync.controller';
import {
  SYNC_PUSH_CATALOGUE_PLACEHOLDERS,
  SYNC_PUSH_REPLAY_OPERATIONS,
} from '../../sync/sync-push-replay-policy.helper';

const policy = { catalogueOperationId: 'EMAIL.TRANSACTIONAL.SEND' };

describe('FR-010 timeout after a possible effect answers with a reconciliation identity', () => {
  it('maps gateway and timeout failures to the indeterminate code, never a 502/504', () => {
    for (const err of [
      new GatewayTimeoutException(),
      new BadGatewayException(),
      Object.assign(new Error('x'), { name: 'TimeoutError' }),
    ]) {
      const mapped = mapPossibleEffectTimeout(
        err,
        policy,
        'intent-1',
        'effect-1',
      ) as DomainException;
      expect(mapped.code).toBe(ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE);
      expect(mapped.getStatus()).toBe(409);
      expect(mapped.details).toEqual({
        reconciliation_identity: {
          catalogue_operation_id: 'EMAIL.TRANSACTIONAL.SEND',
          intent_id: 'intent-1',
          effect_id: 'effect-1',
        },
        client_replay_policy: 'RECONCILE_BEFORE_RETRY',
      });
    }
  });

  it('leaves a validation failure untouched', () => {
    const err = new BadRequestException();
    expect(isPossibleEffectTimeout(err)).toBe(false);
    expect(mapPossibleEffectTimeout(err, policy, 'i')).toBe(err);
  });

  it('reconciliation capabilities are deny-by-default until OWNER-GRANT-001', () => {
    expect(
      Object.values(API_REPLAY_CAPABILITY_GRANTS).every((g) => g.length === 0),
    ).toBe(true);
    expect(
      holdsApiReplayCapability(
        ['admin', 'super_admin'],
        'api_replay.status.read',
      ),
    ).toBe(false);
  });

  it('the status read refuses every caller and touches no data while ungranted', async () => {
    const prisma = {
      api_replay_external_effects: { findFirst: jest.fn() },
      idempotency_keys: { findFirst: jest.fn() },
    };
    const service = new ApiReplayReconciliationService(
      prisma as never,
      {} as never,
    );
    const caller = {
      tenantId: 't',
      actorId: 'a',
      roles: ['admin'],
      scope: { tenantWide: true, organizationIds: [] },
    };
    const err = await service
      .intentStatus(caller, 'i')
      .catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_RECONCILIATION_DENIED,
    );
    expect(prisma.api_replay_external_effects.findFirst).not.toHaveBeenCalled();
  });

  it('keyset cursors round-trip and malformed cursors are rejected', () => {
    const c = {
      createdAt: new Date('2026-11-10T00:00:00.000Z'),
      id: '11111111-1111-4111-8111-111111111111',
    };
    expect(decodeApiReplayCursor(encodeApiReplayCursor(c))).toEqual(c);
    expect(decodeApiReplayCursor('bm90LWEtY3Vyc29y')).toBeNull();
  });
});

describe('FR-010 the sync push route publishes its per-operation client replay policy', () => {
  const ext = (
    Reflect.getMetadata(
      DECORATORS.API_EXTENSION,
      SyncController.prototype.syncTable,
    ) as Record<string, unknown>
  )[API_REPLAY_OPENAPI_EXTENSION] as {
    dispatch_param: string;
    undeclared_value: string;
    operations: Record<string, Record<string, unknown>>;
  };

  it('publishes one entry per declared table through the OpenAPI extension', () => {
    expect(ext.dispatch_param).toBe('table');
    expect(ext.undeclared_value).toBe('REFUSED');
    for (const [table, op] of Object.entries(SYNC_PUSH_REPLAY_OPERATIONS)) {
      expect(ext.operations[table]).toEqual({
        catalogue_operation_id: op.catalogueOperationId,
        replay_semantic: op.semantic,
        client_replay_policy: op.clientPolicy,
        digest_version: op.digestVersion,
        school_scoped: op.schoolScoped,
      });
    }
    expect(ext.operations).not.toHaveProperty('attendance_records');
    expect(ext.operations).not.toHaveProperty('grades');
  });

  it('no sync operation without a stated client policy publishes a resend permission', () => {
    for (const op of Object.values(ext.operations)) {
      expect(['NEVER', 'RECONCILE_BEFORE_RETRY']).toContain(
        op.client_replay_policy,
      );
    }
  });

  it('a sync push timeout after a possible effect answers with its reconciliation identity', () => {
    const mapped = mapPossibleEffectTimeout(
      new GatewayTimeoutException(),
      {
        catalogueOperationId: SYNC_PUSH_CATALOGUE_PLACEHOLDERS.security_rounds,
      },
      'intent-9',
    ) as DomainException;
    expect(mapped.code).toBe(ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE);
    expect(mapped.details).toEqual({
      reconciliation_identity: {
        catalogue_operation_id: 'SYNC.SECURITY_ROUNDS.PUSH',
        intent_id: 'intent-9',
      },
      client_replay_policy: 'RECONCILE_BEFORE_RETRY',
    });
  });
});
