import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { effectHarness } from './api-replay-effect.spec-helper';

describe('FR-006 external effects reserve headroom and a durable audit fact before initiation', () => {
  it('reserve writes the RESERVED effect and its audit fact; nothing is sent yet', async () => {
    const h = effectHarness();
    const id = await h.service.reserve(h.prisma as never, h.scope, h.intent);
    expect(h.effects[0]).toMatchObject({
      id,
      state: 'RESERVED',
      headroom_reservation: 'headroom-1',
      tenant_id: h.scope.tenantId,
      organization_id: h.scope.organizationId,
    });
    expect(h.events).toEqual(['idempotency.reserved']);
    expect(h.provider.initiate).not.toHaveBeenCalled();
  });

  it('refuses the effect when no provider headroom can be reserved', async () => {
    const h = effectHarness({ headroom: null });
    const err = await h.service
      .reserve(h.prisma as never, h.scope, h.intent)
      .catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_EFFECT_DENIED,
    );
    expect(h.effects).toHaveLength(0);
  });

  it('marks the effect INDETERMINATE before calling the provider and keeps it so until reconciliation', async () => {
    const h = effectHarness();
    const id = await h.service.reserve(h.prisma as never, h.scope, h.intent);
    h.provider.initiate.mockImplementationOnce(async () => {
      expect(h.effects[0].state).toBe('INDETERMINATE');
      throw new Error('timeout');
    });
    await expect(h.service.initiate(h.scope, id)).resolves.toEqual({
      state: 'INDETERMINATE',
    });
    expect(h.effects[0].state).toBe('INDETERMINATE');
    expect(h.events).toEqual([
      'idempotency.reserved',
      'idempotency.indeterminate',
    ]);
  });

  it('rechecks the release profile at effect time, not only at request time', async () => {
    const h = effectHarness({ profile: false });
    const id = await h.service.reserve(h.prisma as never, h.scope, h.intent);
    const err = await h.service.initiate(h.scope, id).catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_EFFECT_DENIED,
    );
    expect(h.profile.isOperationEnabled).toHaveBeenCalledWith(
      'EMAIL.TRANSACTIONAL.SEND',
    );
    expect(h.provider.initiate).not.toHaveBeenCalled();
  });

  it('a retry of an initiated effect is answered with the reconciliation identity, never a resend', async () => {
    const h = effectHarness();
    const id = await h.service.reserve(h.prisma as never, h.scope, h.intent);
    await h.service.initiate(h.scope, id);
    const err = await h.service.initiate(h.scope, id).catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE,
    );
    expect(h.provider.initiate).toHaveBeenCalledTimes(1);
  });
});
