import {
  ExecutionContext,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { MobileMoneyEntitlementGuard } from './mobile-money-entitlement.guard';

describe('MobileMoneyEntitlementGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const entitlements = {
    getTenantEntitlements: jest.fn(),
    logEntitlementDenial: jest.fn(),
  };
  const guard = new MobileMoneyEntitlementGuard(
    reflector as unknown as Reflector,
    entitlements as unknown as EntitlementsService,
  );
  const context = (provider?: string): ExecutionContext =>
    ({
      getHandler: () => function handler() {},
      getClass: () => class Controller {},
      switchToHttp: () => ({
        getRequest: () => ({
          user: { sub: 'user-1', tenant_id: 'tenant-1' },
          params: provider ? { provider } : {},
        }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    jest.clearAllMocks();
    reflector.getAllAndOverride.mockReturnValue(false);
  });

  it.each(['mpesa', 'airtel', 'mtn'])(
    'denies unentitled generic %s configuration',
    async (provider) => {
      entitlements.getTenantEntitlements.mockResolvedValue([]);
      await expect(guard.canActivate(context(provider))).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    },
  );

  it.each(['stripe', 'paystack', 'bank_transfer'])(
    'does not over-gate the non-mobile provider %s',
    async (provider) => {
      await expect(guard.canActivate(context(provider))).resolves.toBe(true);
      expect(entitlements.getTenantEntitlements).not.toHaveBeenCalled();
    },
  );

  it('allows an explicit mobile route when the add-on is enabled', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    entitlements.getTenantEntitlements.mockResolvedValue([
      { feature_key: 'mobile_money', is_enabled: true, limit_value: null },
    ]);

    await expect(guard.canActivate(context())).resolves.toBe(true);
  });

  it('fails closed when entitlement resolution is unavailable', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    entitlements.getTenantEntitlements.mockRejectedValue(new Error('down'));

    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
