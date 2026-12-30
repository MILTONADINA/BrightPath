import { Reflector } from '@nestjs/core';
import { DECORATORS } from '@nestjs/swagger';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SKIP_IDEMPOTENCY_KEY } from '../common/skip-idempotency.decorator';
import {
  apiReplayBinding,
  apiReplayRequestPolicy,
  API_REPLAY_BASE_ABSENT,
} from '../common/api-replay/api-replay-dispatch.helper';
import {
  API_REPLAY_BODY_POLICY_KEY,
  API_REPLAY_OPENAPI_EXTENSION,
  resolveApiReplayBodyPolicy,
} from '../common/api-replay/api-replay-policy.decorator';
import { request as replayRequest } from '../common/api-replay/api-replay-dispatch.spec-helper';
import { OFFLINE_RECOVERY_OPERATION_KEY } from '../offline/offline-recovery.helper';
import { SyncOperationController } from './sync-operation.controller';
import { SYNC_OPERATION_IDS } from './sync-operation-catalogue';
import {
  SYNC_INTENT_REPLAY_FIELD,
  SYNC_INTENT_REPLAY_OPERATIONS,
} from './sync-intent-replay-policy.helper';

/**
 * Feature 57 owns POST /sync/intents and POST /sync/intents/batch; feature 56
 * owns their replay semantics. The routes carry a body-keyed replay declaration
 * (operation_id selects the operation, never the HTTP method) that declares no
 * operation yet, so the dispatch refuses every request before any write.
 */
const refusalCode = (fn: () => unknown): unknown => {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    return (error as DomainException).code;
  }
  return undefined;
};

describe('feature 56 replay attached to the feature 57 intent routes', () => {
  const reflector = new Reflector();
  const handlers = {
    submit: SyncOperationController.prototype.submit,
    submitBatch: SyncOperationController.prototype.submitBatch,
  };

  it.each(Object.entries(handlers))(
    '%s carries the body-keyed declaration and bypasses the method-keyed interceptor',
    (_name, handler) => {
      const declared = reflector.get(API_REPLAY_BODY_POLICY_KEY, handler);
      expect(declared).toMatchObject({ field: SYNC_INTENT_REPLAY_FIELD });
      expect(reflector.get(SKIP_IDEMPOTENCY_KEY, handler)).toBe(true);
      expect(
        Reflect.getMetadata(DECORATORS.API_EXTENSION, handler)?.[
          API_REPLAY_OPENAPI_EXTENSION
        ],
      ).toMatchObject({
        dispatch_body_field: 'operation_id',
        undeclared_value: 'REFUSED',
      });
      expect(Reflect.getMetadata(OFFLINE_RECOVERY_OPERATION_KEY, handler)).toBe(
        'sync.replay',
      );
    },
  );

  it('the status read is gated by the profile but is not an effectful replay route', () => {
    const status = SyncOperationController.prototype.status;
    expect(reflector.get(API_REPLAY_BODY_POLICY_KEY, status)).toBeUndefined();
    expect(Reflect.getMetadata(OFFLINE_RECOVERY_OPERATION_KEY, status)).toBe(
      'sync.replay',
    );
  });

  it('no sync operation has a declared replay contract yet (never guessed)', () => {
    expect(Object.keys(SYNC_INTENT_REPLAY_OPERATIONS)).toEqual([]);
  });

  it('every catalogue operation, and a batch body, is refused before any write', () => {
    const declared = reflector.get(API_REPLAY_BODY_POLICY_KEY, handlers.submit);
    for (const operation_id of [
      ...SYNC_OPERATION_IDS,
      'clinic_visits.upsert',
    ]) {
      expect(
        refusalCode(() =>
          apiReplayRequestPolicy(
            replayRequest({ body: { operation_id } } as never),
            declared,
          ),
        ),
      ).toBe(ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED);
    }
    expect(
      refusalCode(() =>
        apiReplayRequestPolicy(
          replayRequest({ body: { items: [] } } as never),
          declared,
        ),
      ),
    ).toBe(ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED);
  });

  it('a body-keyed declaration selects by the body value; the transport method never does', () => {
    const declared = resolveApiReplayBodyPolicy({
      field: 'operation_id',
      operations: {
        'probe.create': {
          catalogueOperationId: 'PROBE.CREATE',
          semantic: 'CREATE',
          schoolScoped: false,
          digestVersion: 1,
          baseVersionFields: ['_base_updated_at'],
        },
      },
    });
    const body = { operation_id: 'probe.create' };
    const viaPost = apiReplayRequestPolicy(
      replayRequest({ method: 'POST', body } as never),
      declared,
    );
    const viaPut = apiReplayRequestPolicy(
      replayRequest({ method: 'PUT', body } as never),
      declared,
    );
    expect(viaPut).toBe(viaPost);
    expect(viaPost.catalogueOperationId).toBe('PROBE.CREATE');
    // An absent declared base version binds as ABSENT (create), never omitted.
    const binding = apiReplayBinding(
      replayRequest({
        body: { ...body, intent_id: '33333333-3333-4333-8333-333333333333' },
      } as never),
      viaPost,
    );
    expect(binding.baseVersions).toEqual({
      _base_updated_at: API_REPLAY_BASE_ABSENT,
    });
    expect(
      refusalCode(() =>
        apiReplayRequestPolicy(
          replayRequest({ body: { operation_id: 'probe.other' } } as never),
          declared,
        ),
      ),
    ).toBe(ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED);
  });
});
