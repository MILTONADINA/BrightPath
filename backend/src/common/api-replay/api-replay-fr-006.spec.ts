import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { effectHarness } from './api-replay-effect.spec-helper';
import { ApiReplayEffectBoundaryService } from './api-replay-effect-boundary.service';
import {
  ApiReplaySandboxEmailProvider,
  apiReplayEmailIdempotencyKey,
} from './api-replay-email-provider.adapter';
import { NoSignedReleaseProfile } from './api-replay-effect.ports';
import { EmailSandboxTransport } from '../../communication/email/email-sandbox-transport';
import { deliverEmailThroughEffectBoundary } from '../../communication/email/email-effect-delivery.helper';

describe('FR-006 external effects reserve headroom and a durable audit fact before initiation', () => {
  it('BP-BLUEPRINT-0391-001 FR-006 reserve writes the RESERVED effect and its audit fact; nothing is sent yet', async () => {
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

  it('BP-BLUEPRINT-0391-001 FR-006 refuses the effect when no provider headroom can be reserved', async () => {
    const h = effectHarness({ headroom: null });
    const err = await h.service
      .reserve(h.prisma as never, h.scope, h.intent)
      .catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_EFFECT_DENIED,
    );
    expect(h.effects).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0391-001 FR-006 marks the effect INDETERMINATE before calling the provider and keeps it so until reconciliation', async () => {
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

  it('BP-BLUEPRINT-0391-001 FR-006 rechecks the release profile at effect time, not only at request time', async () => {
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

  it('BP-BLUEPRINT-0391-001 FR-006 a retry of an initiated effect is answered with the reconciliation identity, never a resend', async () => {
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

describe('FR-006 email (the one V1 external effect) goes through the reserve-first boundary', () => {
  const ORIGINAL_ENV = { ...process.env };
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  function emailBoundary(opts: { headroom?: string | null } = {}) {
    const h = effectHarness(opts);
    const transport = new EmailSandboxTransport();
    const send = jest.spyOn(transport, 'send');
    const service = new ApiReplayEffectBoundaryService(
      h.prisma as never,
      new ApiReplaySandboxEmailProvider(transport),
      h.headroom,
      h.profile,
    );
    return { h, service, send };
  }

  const message = { to: 'parent@x.test', subject: 'Reminder', text: 'Owed' };

  it('AC2 a hold on a copied address after the claim suppresses the entire envelope', async () => {
    const { h, service, send } = emailBoundary();
    h.prisma.$queryRaw.mockImplementation(({ values }) =>
      Promise.resolve([
        {
          guardian_hold:
            h.events.includes('idempotency.indeterminate') &&
            values[4].includes('copy@x.test'),
        },
      ]),
    );
    const result = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      { scope: h.scope, intentId: h.intent.intentId },
      { ...message, cc: 'copy@x.test' },
    );
    expect(send).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
    expect(h.prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0391-001 FR-006 reserves headroom and the audit fact before the sandbox adapter is reached, then stays INDETERMINATE', async () => {
    process.env.NODE_ENV = 'test';
    const { h, service, send } = emailBoundary();
    const effect = { scope: h.scope, intentId: h.intent.intentId };
    const result = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      effect,
      message,
    );
    expect(result).toMatchObject({
      success: true,
      effectState: 'INDETERMINATE',
    });
    expect(h.headroom.reserve).toHaveBeenCalledWith(
      h.scope.tenantId,
      'sandbox-email',
      h.intent.intentId,
    );
    expect(h.effects[0]).toMatchObject({
      state: 'INDETERMINATE',
      catalogue_operation_id: 'EMAIL.TRANSACTIONAL.SEND',
      provider: 'sandbox-email',
      provider_reference: result.messageId,
    });
    expect(h.events).toEqual([
      'idempotency.reserved',
      'idempotency.indeterminate',
    ]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1]).toBe(
      apiReplayEmailIdempotencyKey(h.effects[0].id as string),
    );
  });

  it('BP-BLUEPRINT-0391-001 FR-006 no headroom => nothing reserved, nothing sent', async () => {
    process.env.NODE_ENV = 'test';
    const { h, service, send } = emailBoundary({ headroom: null });
    const result = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      { scope: h.scope, intentId: h.intent.intentId },
      message,
    );
    expect(result).toEqual({ success: false, error: 'EMAIL_EFFECT_DENIED' });
    expect(h.effects).toHaveLength(0);
    expect(send).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0391-001 FR-006 the profile is rechecked at the effect boundary: disabled => denied, row retained RESERVED', async () => {
    process.env.NODE_ENV = 'test';
    const { h, service, send } = emailBoundary();
    h.profile.isOperationEnabled.mockResolvedValue(false);
    const result = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      { scope: h.scope, intentId: h.intent.intentId },
      message,
    );
    expect(result).toMatchObject({
      success: false,
      error: 'EMAIL_EFFECT_DENIED',
      effectState: 'RESERVED',
    });
    expect(h.effects[0].state).toBe('RESERVED');
    expect(h.events).toEqual(['idempotency.reserved', 'idempotency.denied']);
    expect(send).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0391-001 FR-006 an incomplete scope (no school or actor) is refused before any reservation', async () => {
    const { h, service } = emailBoundary();
    const result = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      {
        scope: { ...h.scope, organizationId: '' },
        intentId: h.intent.intentId,
      },
      message,
    );
    expect(result).toEqual({
      success: false,
      error: 'EMAIL_EFFECT_SCOPE_INVALID',
    });
    expect(h.headroom.reserve).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0391-001 FR-006 the sandbox adapter refuses outside development/test, leaving the effect INDETERMINATE', async () => {
    process.env.NODE_ENV = 'production';
    const { h, service } = emailBoundary();
    const result = await deliverEmailThroughEffectBoundary(
      service,
      h.prisma as never,
      { scope: h.scope, intentId: h.intent.intentId },
      message,
    );
    expect(result).toMatchObject({
      success: false,
      error: 'EMAIL_EFFECT_INDETERMINATE',
    });
    expect(h.effects[0].state).toBe('INDETERMINATE');
    expect(h.effects[0].provider_reference).toBeNull();
  });

  it('BP-BLUEPRINT-0391-001 FR-006 the default module binding keeps the profile port fail-closed', async () => {
    await expect(
      new NoSignedReleaseProfile().isOperationEnabled(),
    ).resolves.toBe(false);
  });
});
