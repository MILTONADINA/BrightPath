import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { effectHarness } from './api-replay-effect.spec-helper';

describe('FR-007 revocation denies a new effect but keeps reconciliation possible', () => {
  it('a revoked actor cannot start the effect; the reserved intent is retained', async () => {
    const h = effectHarness();
    const id = await h.service.reserve(h.prisma as never, h.scope, h.intent);
    h.revokeActor();
    const err = await h.service.initiate(h.scope, id).catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_EFFECT_DENIED,
    );
    expect(h.effects[0].state).toBe('RESERVED');
    expect(h.events).toContain('idempotency.denied');
    expect(h.provider.initiate).not.toHaveBeenCalled();
  });

  it('after revocation an authorized reconciliation reads status and never initiates', async () => {
    const h = effectHarness();
    const id = await h.service.reserve(h.prisma as never, h.scope, h.intent);
    await h.service.initiate(h.scope, id);
    h.revokeActor();
    await expect(h.service.reconcile(h.scope, id, true)).resolves.toEqual({
      state: 'CONFIRMED',
    });
    expect(h.provider.initiate).toHaveBeenCalledTimes(1);
    expect(h.provider.status).toHaveBeenCalledWith(id, 'sandbox-ref');
    expect(h.events).toContain('idempotency.reconciled');
  });

  it('reconciliation without the narrow capability is refused', async () => {
    const h = effectHarness();
    const id = await h.service.reserve(h.prisma as never, h.scope, h.intent);
    const err = await h.service
      .reconcile(h.scope, id, false)
      .catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_RECONCILIATION_DENIED,
    );
  });
});
