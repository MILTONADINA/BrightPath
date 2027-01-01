import {
  GatewayTimeoutException,
  BadGatewayException,
  BadRequestException,
} from '@nestjs/common';
import {
  CLIENT_REPLAY_POLICIES,
  clientRetryVerdict,
  defaultClientPolicy,
  REPLAY_SEMANTICS,
  timeoutAfterPossibleEffect,
} from '../graph-api-replay-policy-helper';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { SCHOOL_CAPABILITIES } from '../../auth/role-grants/school-capability.catalogue';
import { API_REPLAY_CAPABILITIES } from './api-replay.capabilities';
import { ApiReplayReconciliationService } from './api-replay-reconciliation.service';
import {
  decodeApiReplayCursor,
  encodeApiReplayCursor,
} from './api-replay-reconciliation-read.helper';
import {
  isPossibleEffectTimeout,
  mapPossibleEffectTimeout,
} from './api-replay-timeout.helper';

const policy = { catalogueOperationId: 'EMAIL.TRANSACTIONAL.SEND' };

describe('FR-010 timeout after a possible effect answers with a reconciliation identity', () => {
  it('BP-BLUEPRINT-0393-001 FR-010 maps gateway and timeout failures to the indeterminate code, never a 502/504', () => {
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

  it('BP-BLUEPRINT-0393-001 FR-010 leaves a validation failure untouched', () => {
    const err = new BadRequestException();
    expect(isPossibleEffectTimeout(err)).toBe(false);
    expect(mapPossibleEffectTimeout(err, policy, 'i')).toBe(err);
  });

  it('BP-BLUEPRINT-0393-001 FR-010 reconciliation capabilities are named school capabilities no role carries', () => {
    expect(
      Object.values(API_REPLAY_CAPABILITIES).map((id) => [
        id,
        Object.keys(SCHOOL_CAPABILITIES).includes(id),
      ]),
    ).toEqual([
      ['api.replay.status.read', true],
      ['api.replay.effect.reconcile', true],
    ]);
  });

  it('BP-BLUEPRINT-0393-001 FR-010 the status read refuses a caller with no tenant and touches no data', async () => {
    const prisma = {
      api_replay_external_effects: { findFirst: jest.fn() },
      idempotency_keys: { findFirst: jest.fn() },
    };
    const service = new ApiReplayReconciliationService(
      prisma as never,
      {} as never,
    );
    const caller = {
      tenantId: '',
      actorId: 'a',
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

  it('BP-BLUEPRINT-0393-001 FR-010 keyset cursors round-trip and malformed cursors are rejected', () => {
    const c = {
      createdAt: new Date('2026-11-10T00:00:00.000Z'),
      id: '11111111-1111-4111-8111-111111111111',
    };
    expect(decodeApiReplayCursor(encodeApiReplayCursor(c))).toEqual(c);
    expect(decodeApiReplayCursor('bm90LWEtY3Vyc29y')).toBeNull();
  });
});

// The sync intent routes' replay declaration (feature 57 routes, feature 56
// semantics) is proved in backend/src/sync/sync-intent-replay-policy.spec.ts.

describe('FR-010 the published per-operation client replay policy', () => {
  it('BP-BLUEPRINT-0393-001 FR-010 publishes exactly the four client policies and a fail-closed default per semantic', () => {
    expect([...CLIENT_REPLAY_POLICIES].sort()).toEqual([
      'AFTER_DELAY',
      'AFTER_REFRESH',
      'NEVER',
      'RECONCILE_BEFORE_RETRY',
    ]);
    for (const s of REPLAY_SEMANTICS) {
      expect(CLIENT_REPLAY_POLICIES).toContain(defaultClientPolicy(s));
    }
    // a provider effect is never blindly replayed
    expect(defaultClientPolicy('PROVIDER_EFFECT')).toBe(
      'RECONCILE_BEFORE_RETRY',
    );
  });

  it('BP-BLUEPRINT-0393-001 FR-010 a timeout after a possible effect is a 409 indeterminate answer carrying the intent, never a resend permission', () => {
    const answer = timeoutAfterPossibleEffect('intent-9', 'EMAIL.SEND');
    expect(answer.status).toBe(409);
    expect(answer.reconciliationIdentity).toEqual({
      intentId: 'intent-9',
      operation: 'EMAIL.SEND',
    });
    const binding = {
      principal: 'p',
      scope: 's',
      bodyDigest: 'd',
      operation: 'EMAIL.SEND',
      intentId: 'intent-9',
      idempotencyKey: 'k',
      sessionGeneration: 1,
    };
    expect(
      clientRetryVerdict('RECONCILE_BEFORE_RETRY', 'TIMEOUT', binding, binding),
    ).toEqual({ action: 'QUERY_ORIGINAL_INTENT' });
  });
});
