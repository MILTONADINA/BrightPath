import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { effectHarness } from './api-replay-effect.spec-helper';
import { ApiReplayEffectBoundaryService } from './api-replay-effect-boundary.service';
import { ApiReplaySandboxEmailProvider } from './api-replay-email-provider.adapter';
import { EmailSandboxTransport } from '../../communication/email/email-sandbox-transport';
import { deliverEmailThroughEffectBoundary } from '../../communication/email/email-effect-delivery.helper';

describe('FR-007 revocation denies a new effect but keeps reconciliation possible', () => {
  it('BP-BLUEPRINT-0391-001 FR-007 a revoked actor cannot start the effect; the reserved intent is retained', async () => {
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

  it('BP-BLUEPRINT-0391-001 FR-007 after revocation an authorized reconciliation reads status and never initiates', async () => {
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

  it('BP-BLUEPRINT-0391-001 FR-007 reconciliation without the narrow capability is refused', async () => {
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

describe('FR-007 email: revocation denies a new send; reconciliation reads status only', () => {
  const ORIGINAL_ENV = { ...process.env };
  beforeEach(() => {
    process.env.NODE_ENV = 'test';
  });
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  function emailBoundary() {
    const h = effectHarness();
    // Real Prisma reports the unique (tenant_id, intent_id) clash as P2002.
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
    const status = jest.spyOn(transport, 'status');
    const service = new ApiReplayEffectBoundaryService(
      h.prisma as never,
      new ApiReplaySandboxEmailProvider(transport),
      h.headroom,
      h.profile,
    );
    const effect = { scope: h.scope, intentId: h.intent.intentId };
    return { h, service, send, status, effect };
  }

  const message = { to: 'parent@x.test', subject: 'Reminder', text: 'Owed' };

  it('BP-BLUEPRINT-0391-001 FR-007 an actor revoked after reservation cannot start the email; the intent is retained', async () => {
    const { h, service, send, effect } = emailBoundary();
    const effectId = await service.reserve(h.prisma as never, h.scope, {
      intentId: effect.intentId,
      catalogueOperationId: 'EMAIL.TRANSACTIONAL.SEND',
      provider: 'sandbox-email',
    });
    h.revokeActor();
    const result = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      effect,
      message,
    );
    expect(result).toMatchObject({
      success: false,
      error: 'EMAIL_EFFECT_DENIED',
      effectId,
    });
    expect(h.effects).toHaveLength(1);
    expect(h.effects[0].state).toBe('RESERVED');
    expect(send).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0391-001 FR-007 after a send and revocation, authorized reconciliation confirms via status and never re-sends', async () => {
    const { h, service, send, status, effect } = emailBoundary();
    const sent = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      effect,
      message,
    );
    h.revokeActor();
    await expect(
      service.reconcile(h.scope, sent.effectId as string, true),
    ).resolves.toEqual({ state: 'CONFIRMED' });
    expect(status).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(h.events).toContain('idempotency.reconciled');
  });

  it('BP-BLUEPRINT-0391-001 FR-007 a retry of the same intent after revocation is never a replacement send', async () => {
    const { h, service, send, effect } = emailBoundary();
    await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      effect,
      message,
    );
    h.revokeActor();
    const retry = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      effect,
      message,
    );
    expect(retry).toMatchObject({
      success: false,
      error: 'EMAIL_EFFECT_INDETERMINATE',
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(h.effects).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0391-001 FR-007 the sandbox adapter status() never initiates, and an unknown reference stays UNKNOWN', async () => {
    const transport = new EmailSandboxTransport();
    const send = jest.spyOn(transport, 'send');
    const adapter = new ApiReplaySandboxEmailProvider(transport);
    await expect(adapter.status('effect-x', null)).resolves.toBe('UNKNOWN');
    await expect(adapter.status('effect-x', 'forged')).resolves.toBe('UNKNOWN');
    expect(send).not.toHaveBeenCalled();
  });
});
