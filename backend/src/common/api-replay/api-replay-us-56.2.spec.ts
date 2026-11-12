import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { effectHarness } from './api-replay-effect.spec-helper';
import { ApiReplayEffectBoundaryService } from './api-replay-effect-boundary.service';
import { ApiReplaySandboxEmailProvider } from './api-replay-email-provider.adapter';
import { EmailSandboxTransport } from '../../communication/email/email-sandbox-transport';
import { deliverEmailThroughEffectBoundary } from '../../communication/email/email-effect-delivery.helper';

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

describe('US-56.2 email journey (BP-BLUEPRINT-0391-FRESH002-AC-002): reserved first, reconcilable after revocation', () => {
  const ORIGINAL_ENV = { ...process.env };
  beforeEach(() => {
    process.env.NODE_ENV = 'test';
  });
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  function emailJourney() {
    const h = effectHarness();
    const create = h.prisma.api_replay_external_effects.create;
    h.prisma.api_replay_external_effects.create = jest.fn(
      async (args: { data: Record<string, unknown> }) => {
        try {
          return await create(args);
        } catch (e) {
          throw Object.assign(e as Error, { code: 'P2002' });
        }
      },
    );
    const transport = new EmailSandboxTransport();
    const send = jest.spyOn(transport, 'send');
    const service = new ApiReplayEffectBoundaryService(
      h.prisma as never,
      new ApiReplaySandboxEmailProvider(transport),
      h.headroom,
      h.profile,
    );
    const effect = { scope: h.scope, intentId: h.intent.intentId };
    return { h, service, send, effect };
  }

  const message = { to: 'parent@x.test', subject: 'Reminder', text: 'Owed' };

  it('profile disabled after authorization: the email is denied, the intent retained, reconciliation admitted', async () => {
    const { h, service, send, effect } = emailJourney();
    h.profile.isOperationEnabled.mockResolvedValue(false);
    const denied = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      effect,
      message,
    );
    expect(denied).toMatchObject({ error: 'EMAIL_EFFECT_DENIED' });
    expect(h.effects).toHaveLength(1);
    await expect(
      service.reconcile(h.scope, denied.effectId as string, true),
    ).resolves.toEqual({ state: 'RESERVED' });
    expect(send).not.toHaveBeenCalled();
  });

  it('lost response after possible send, then revocation: INDETERMINATE until reconciliation, never a replacement', async () => {
    const { h, service, send, effect } = emailJourney();
    send.mockImplementationOnce(async () => {
      throw new Error('socket hang up after provider acceptance');
    });
    const lost = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      effect,
      message,
    );
    expect(lost).toMatchObject({
      success: false,
      error: 'EMAIL_EFFECT_INDETERMINATE',
      effectState: 'INDETERMINATE',
    });
    h.revokeActor();
    // Unknown reference: reconciliation reads status and keeps INDETERMINATE.
    await expect(
      service.reconcile(h.scope, lost.effectId as string, true),
    ).resolves.toEqual({ state: 'INDETERMINATE' });
    // A client retry of the same intent is answered, never re-sent.
    const retry = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      effect,
      message,
    );
    expect(retry).toMatchObject({ error: 'EMAIL_EFFECT_INDETERMINATE' });
    expect(send).toHaveBeenCalledTimes(1);
    expect(h.effects).toHaveLength(1);
  });

  it('reconciliation without the narrow capability is refused even for the original intent', async () => {
    const { h, service, effect } = emailJourney();
    const sent = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      effect,
      message,
    );
    const err = await service
      .reconcile(h.scope, sent.effectId as string, false)
      .catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_RECONCILIATION_DENIED,
    );
  });
});
