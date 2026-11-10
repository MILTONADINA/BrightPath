import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { effectHarness } from './api-replay-effect.spec-helper';

describe('US-56.2 external effects are reserved first and stay reconcilable', () => {
  it('profile disabled between authorization and the boundary: denied, retained, reconcilable, no replacement', async () => {
    const h = effectHarness();
    const id = await h.service.reserve(h.prisma as never, h.scope, h.intent);
    h.profile.isOperationEnabled.mockResolvedValue(false);
    const err = await h.service.initiate(h.scope, id).catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_EFFECT_DENIED,
    );
    expect(h.effects).toHaveLength(1);
    await expect(h.service.reconcile(h.scope, id, true)).resolves.toEqual({
      state: 'RESERVED',
    });
    expect(h.provider.initiate).not.toHaveBeenCalled();
  });

  it('lost response after possible provider success then revocation: only reconciliation, one effect per intent', async () => {
    const h = effectHarness();
    const id = await h.service.reserve(h.prisma as never, h.scope, h.intent);
    h.provider.status.mockResolvedValueOnce('UNKNOWN');
    await h.service.initiate(h.scope, id);
    h.revokeActor();
    await expect(h.service.reconcile(h.scope, id, true)).resolves.toEqual({
      state: 'INDETERMINATE',
    });
    await expect(
      h.service.reserve(h.prisma as never, h.scope, h.intent),
    ).rejects.toThrow('unique(tenant_id, intent_id)');
    await expect(h.service.reconcile(h.scope, id, true)).resolves.toEqual({
      state: 'CONFIRMED',
    });
    expect(h.provider.initiate).toHaveBeenCalledTimes(1);
  });

  it('a different tenant or school cannot see or act on the effect', async () => {
    const h = effectHarness();
    const id = await h.service.reserve(h.prisma as never, h.scope, h.intent);
    const foreign = {
      ...h.scope,
      organizationId: '77777777-7777-4777-8777-777777777777',
    };
    const err = await h.service
      .reconcile(foreign, id, true)
      .catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });
});
