import {
  ExecutionContext,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { NotificationTestEntitlementGuard } from './notification-test-entitlement.guard';

describe('NotificationTestEntitlementGuard', () => {
  const entitlements = {
    getTenantEntitlements: jest.fn(),
    logEntitlementDenial: jest.fn(),
  };
  const guard = new NotificationTestEntitlementGuard(
    entitlements as unknown as EntitlementsService,
  );
  const context = (channel: string): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          user: { sub: 'user-1', tenant_id: 'tenant-1' },
          body: { channel },
        }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => jest.clearAllMocks());

  it('denies an SMS test when sms_notifications is not entitled', async () => {
    entitlements.getTenantEntitlements.mockResolvedValue([]);

    await expect(guard.canActivate(context('sms'))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(entitlements.logEntitlementDenial).toHaveBeenCalledWith(
      'tenant-1',
      'user-1',
      'sms_notifications',
      expect.any(String),
      'NotificationTemplatesController.sendTest',
    );
  });

  it('allows an SMS test only when the paid feature is enabled', async () => {
    entitlements.getTenantEntitlements.mockResolvedValue([
      {
        feature_key: 'sms_notifications',
        is_enabled: true,
        limit_value: null,
      },
    ]);

    await expect(guard.canActivate(context('sms'))).resolves.toBe(true);
  });

  it.each(['email', 'push', 'in_app'])(
    'does not over-gate the free %s test channel',
    async (channel) => {
      await expect(guard.canActivate(context(channel))).resolves.toBe(true);
      expect(entitlements.getTenantEntitlements).not.toHaveBeenCalled();
    },
  );

  it('fails closed when the SMS entitlement cannot be resolved', async () => {
    entitlements.getTenantEntitlements.mockRejectedValue(new Error('down'));

    await expect(guard.canActivate(context('sms'))).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
