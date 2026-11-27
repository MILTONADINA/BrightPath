import { Reflector } from '@nestjs/core';
import {
  RequireWebhookCapability,
  WEBHOOK_CAPABILITY_KEY,
  WebhookCapabilityGuard,
  type WebhookCapabilityGrantSource,
} from './webhook-capability.guard';

const handler = () => undefined;
const ctx = (user?: Record<string, unknown>) =>
  ({
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as never;

describe('WebhookCapabilityGuard', () => {
  const reflector = new Reflector();
  let required: string | undefined;
  beforeEach(() => {
    required = 'webhook.manage';
    jest.spyOn(reflector, 'get').mockImplementation(() => required as never);
  });
  afterEach(() => jest.restoreAllMocks());

  it('publishes the required capability as handler metadata', () => {
    class T {
      @RequireWebhookCapability('webhook.manage' as never)
      m() {}
    }
    jest.restoreAllMocks();
    expect(Reflect.getMetadata(WEBHOOK_CAPABILITY_KEY, T.prototype.m)).toBe(
      'webhook.manage',
    );
  });

  it('passes handlers that declare no capability', async () => {
    required = undefined;
    await expect(
      new WebhookCapabilityGuard(reflector).canActivate(ctx()),
    ).resolves.toBe(true);
  });

  it('allows a caller whose grant source names the capability, asking for that tenant and actor', async () => {
    const grants: WebhookCapabilityGrantSource = {
      grantedCapabilities: jest.fn().mockResolvedValue(['webhook.manage']),
    };
    const guard = new WebhookCapabilityGuard(reflector, grants);
    await expect(
      guard.canActivate(ctx({ tenant_id: 't1', sub: 'u1' })),
    ).resolves.toBe(true);
    expect(grants.grantedCapabilities).toHaveBeenCalledWith('t1', 'u1');
  });

  it('denies when no grant source is bound, even for an admin-looking user', async () => {
    const guard = new WebhookCapabilityGuard(reflector);
    await expect(
      guard.canActivate(ctx({ tenant_id: 't1', sub: 'u1', role: 'admin' })),
    ).rejects.toMatchObject({
      code: 'WEBHOOK.CAPABILITY.REQUIRED',
    });
  });

  it('denies without consulting grants when tenant or actor is missing', async () => {
    const grants = { grantedCapabilities: jest.fn() };
    const guard = new WebhookCapabilityGuard(reflector, grants);
    await expect(guard.canActivate(ctx({ sub: 'u1' }))).rejects.toThrow();
    await expect(guard.canActivate(ctx(undefined))).rejects.toThrow();
    expect(grants.grantedCapabilities).not.toHaveBeenCalled();
  });

  it('denies a caller granted other capabilities and logs only the capability name', async () => {
    const grants = {
      grantedCapabilities: jest.fn().mockResolvedValue(['other']),
    };
    const guard = new WebhookCapabilityGuard(reflector, grants);
    const warn = jest
      .spyOn(
        (guard as unknown as { logger: { warn: () => void } }).logger,
        'warn',
      )
      .mockImplementation();
    await expect(
      guard.canActivate(
        ctx({ tenant_id: 'tenant-secret', sub: 'user-secret' }),
      ),
    ).rejects.toMatchObject({
      details: { capability: 'webhook.manage' },
    });
    expect(warn).toHaveBeenCalledWith(
      'Webhook capability denied: webhook.manage',
    );
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/secret/);
  });
});
