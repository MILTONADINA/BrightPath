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

// The sync intent routes' replay declaration (feature 57 routes, feature 56
// semantics) is proved in backend/src/sync/sync-intent-replay-policy.spec.ts.
