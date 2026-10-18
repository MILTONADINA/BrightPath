import { requestFixture } from '../../test/request-fixture';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinanceGatewaySettingsController } from './finance-gateway-settings.controller';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { FinanceGatewaysService } from './finance-gateways.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { MobileMoneyEntitlementGuard } from './mobile-money-entitlement.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { RoleScopedRequest } from '../auth/roles.guard';

const tenantWideScope = { tenantWide: true, organizationIds: [] };
const req = {
  user: { sub: 'u-1' },
  organizationScope: tenantWideScope,
} as unknown as RoleScopedRequest;

describe('FinanceGatewaySettingsController', () => {
  let controller: FinanceGatewaySettingsController;
  let svc: jest.Mocked<FinanceGatewaySettingsService>;
  let rows: jest.Mocked<FinanceGatewaysService>;

  beforeEach(async () => {
    svc = {
      get: jest.fn().mockResolvedValue(null),
      upsert: jest.fn().mockResolvedValue({ success: true }),
      test: jest.fn().mockResolvedValue({ success: false }),
      configureGateway: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<FinanceGatewaySettingsService>;
    rows = {
      toggle: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<FinanceGatewaysService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceGatewaySettingsController],
      providers: [
        { provide: FinanceGatewaySettingsService, useValue: svc },
        { provide: FinanceGatewaysService, useValue: rows },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(MobileMoneyEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceGatewaySettingsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('gates every explicit M-Pesa settings route', () => {
    for (const method of ['getMpesa', 'setMpesa', 'testMpesa'] as const) {
      const guards =
        (Reflect.getMetadata(
          GUARDS_METADATA,
          FinanceGatewaySettingsController.prototype[method],
        ) as Array<{ name?: string }> | undefined) ?? [];
      expect(guards.map((guard) => guard.name)).toContain(
        'MobileMoneyEntitlementGuard',
      );
    }
  });

  it('mpesa get/set/test delegate with the gateway key', async () => {
    await controller.getMpesa(req);
    expect(svc.get).toHaveBeenCalledWith('u-1', 'mpesa');
    await controller.setMpesa(req, { consumer_key: 'ck' } as any);
    expect(svc.upsert).toHaveBeenCalledWith('u-1', 'mpesa', {
      consumer_key: 'ck',
    });
    await controller.testMpesa(req);
    expect(svc.test).toHaveBeenCalledWith('u-1', 'mpesa');
  });

  it('stripe get/set/test delegate with the gateway key', async () => {
    await controller.getStripe(req);
    expect(svc.get).toHaveBeenCalledWith('u-1', 'stripe');
    await controller.setStripe(req, { secret_key: 'sk' } as any);
    expect(svc.upsert).toHaveBeenCalledWith('u-1', 'stripe', {
      secret_key: 'sk',
    });
    await controller.testStripe(req);
    expect(svc.test).toHaveBeenCalledWith('u-1', 'stripe');
  });

  it('configure delegates by gateway id', async () => {
    // The body is a validated DTO now, so the delegated payload is the
    // whitelisted credential set — not whatever arbitrary keys arrived.
    await controller.configure(req, 'g-1', { api_key: 'dummy-key' });
    expect(svc.configureGateway).toHaveBeenCalledWith('u-1', 'g-1', {
      api_key: 'dummy-key',
    });
  });

  it('configure refuses an empty body instead of erasing stored credentials', () => {
    expect(() => controller.configure(req, 'g-1', {})).toThrow(
      BadRequestException,
    );
    expect(svc.configureGateway).not.toHaveBeenCalled();
  });

  it('toggle delegates the enabled flag to the gateways service', async () => {
    await controller.toggle(req, 'g-1', { enabled: false });
    expect(rows.toggle).toHaveBeenCalledWith('u-1', 'g-1', false);
  });

  it('falls back to empty sub when JWT has none', async () => {
    await expect(async () =>
      controller.getMpesa(
        requestFixture({
          user: {},
          organizationScope: tenantWideScope,
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.get).not.toHaveBeenCalled();
  });

  it('rejects school-scoped changes to tenant-global gateway settings', () => {
    expect(() =>
      controller.toggle(
        {
          user: { sub: 'u-1' },
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a'],
          },
        } as unknown as RoleScopedRequest,
        'g-1',
        { enabled: true },
      ),
    ).toThrow('tenant-wide finance role');
    expect(rows.toggle).not.toHaveBeenCalled();
  });
});
