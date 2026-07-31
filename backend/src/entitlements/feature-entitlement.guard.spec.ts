import {
  ExecutionContext,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EntitlementsService } from './entitlements.service';
import { FeatureEntitlementGuard } from './feature-entitlement.guard';

describe('FeatureEntitlementGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const entitlements = {
    getTenantEntitlements: jest.fn(),
    logEntitlementDenial: jest.fn(),
  };
  let guard: FeatureEntitlementGuard;

  function AdvancedController() {}
  function advancedRoute() {}

  const context = (request: Record<string, unknown>) =>
    ({
      getHandler: () => advancedRoute,
      getClass: () => AdvancedController,
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    jest.clearAllMocks();
    guard = new FeatureEntitlementGuard(
      reflector as unknown as Reflector,
      entitlements as unknown as EntitlementsService,
    );
  });

  it('does nothing when a route has no required entitlement metadata', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    await expect(guard.canActivate(context({}))).resolves.toBe(true);
    expect(entitlements.getTenantEntitlements).not.toHaveBeenCalled();
  });

  it('fails closed when authenticated tenant context is missing', async () => {
    reflector.getAllAndOverride.mockReturnValue('advanced_analytics');

    await expect(
      guard.canActivate(context({ user: { sub: 'user-1' } })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(entitlements.getTenantEntitlements).not.toHaveBeenCalled();
  });

  it('allows an explicitly enabled feature', async () => {
    reflector.getAllAndOverride.mockReturnValue('advanced_analytics');
    entitlements.getTenantEntitlements.mockResolvedValue([
      {
        feature_key: 'advanced_analytics',
        is_enabled: true,
        limit_value: null,
      },
    ]);

    await expect(
      guard.canActivate(
        context({ tenantId: 'tenant-1', user: { sub: 'user-1' } }),
      ),
    ).resolves.toBe(true);
  });

  it('denies and audits a missing or disabled feature', async () => {
    reflector.getAllAndOverride.mockReturnValue('advanced_analytics');
    entitlements.getTenantEntitlements.mockResolvedValue([
      { feature_key: 'advanced_analytics', is_enabled: false },
    ]);
    entitlements.logEntitlementDenial.mockResolvedValue(undefined);

    await expect(
      guard.canActivate(
        context({
          user: { sub: 'user-1', tenant_id: 'tenant-from-user' },
        }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'FEATURE_NOT_ENTITLED' }),
    });
    expect(entitlements.logEntitlementDenial).toHaveBeenCalledWith(
      'tenant-from-user',
      'user-1',
      'advanced_analytics',
      'Feature is not enabled for the tenant plan',
      'AdvancedController.advancedRoute',
    );
  });

  it('preserves the denial when its audit write fails', async () => {
    reflector.getAllAndOverride.mockReturnValue('advanced_analytics');
    entitlements.getTenantEntitlements.mockResolvedValue([]);
    entitlements.logEntitlementDenial.mockRejectedValue('audit offline');

    await expect(
      guard.canActivate(
        context({ tenantId: 'tenant-1', user: { sub: 'user-1' } }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('fails closed when entitlements cannot be resolved', async () => {
    reflector.getAllAndOverride.mockReturnValue('advanced_analytics');
    entitlements.getTenantEntitlements.mockRejectedValue('RPC offline');

    await expect(
      guard.canActivate(
        context({ tenantId: 'tenant-1', user: { sub: 'user-1' } }),
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(entitlements.logEntitlementDenial).not.toHaveBeenCalled();
  });
});
