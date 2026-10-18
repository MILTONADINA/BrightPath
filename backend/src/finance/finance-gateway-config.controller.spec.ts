import { requestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { FinanceGatewayConfigController } from './finance-gateway-config.controller';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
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

describe('FinanceGatewayConfigController', () => {
  let controller: FinanceGatewayConfigController;
  let svc: jest.Mocked<FinanceGatewaySettingsService>;

  beforeEach(async () => {
    svc = {
      get: jest
        .fn()
        .mockResolvedValue({ is_enabled: true, is_configured: true }),
      upsert: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<FinanceGatewaySettingsService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceGatewayConfigController],
      providers: [{ provide: FinanceGatewaySettingsService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(MobileMoneyEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceGatewayConfigController);
  });

  afterEach(() => jest.clearAllMocks());

  it('wires the provider-aware mobile-money guard on generic config routes', () => {
    const guards =
      (Reflect.getMetadata(GUARDS_METADATA, FinanceGatewayConfigController) as
        Array<{ name?: string }> | undefined) ?? [];
    expect(guards.map((guard) => guard.name)).toContain(
      'MobileMoneyEntitlementGuard',
    );
  });

  it('GET delegates to the service with the normalized provider', async () => {
    await controller.getGateway(req, 'Stripe');
    expect(svc.get).toHaveBeenCalledWith('u-1', 'stripe');
  });

  it('POST flattens config + flags and derives the sub from the JWT', async () => {
    await controller.setGateway(req, 'paystack', {
      config: { api_key: 'pk' },
      is_enabled: true,
      is_sandbox: false,
    });
    expect(svc.upsert).toHaveBeenCalledWith('u-1', 'paystack', {
      api_key: 'pk',
      is_enabled: true,
      is_sandbox: false,
    });
  });

  it('POST tolerates an omitted config blob', async () => {
    await controller.setGateway(req, 'bank_transfer', { is_enabled: true });
    expect(svc.upsert).toHaveBeenCalledWith('u-1', 'bank_transfer', {
      is_enabled: true,
    });
  });

  it('rejects an unsupported provider slug', () => {
    expect(() => controller.getGateway(req, 'evilcorp')).toThrow(
      BadRequestException,
    );
    expect(() =>
      controller.setGateway(req, '../admin', { is_enabled: true }),
    ).toThrow(BadRequestException);
    expect(svc.get).not.toHaveBeenCalled();
    expect(svc.upsert).not.toHaveBeenCalled();
  });

  it('accepts the cash provider (owner billing payment-methods toggle)', async () => {
    await controller.setGateway(req, 'cash', { is_enabled: true });
    expect(svc.upsert).toHaveBeenCalledWith('u-1', 'cash', {
      is_enabled: true,
    });
  });

  it('falls back to empty sub when JWT has none', async () => {
    await expect(async () =>
      controller.getGateway(
        requestFixture({
          user: {},
          organizationScope: tenantWideScope,
        }),
        'mpesa',
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.get).not.toHaveBeenCalled();
  });

  it('rejects school-scoped changes to tenant-global gateway settings', () => {
    expect(() =>
      controller.setGateway(
        {
          user: { sub: 'u-1' },
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a'],
          },
        } as unknown as RoleScopedRequest,
        'stripe',
        { is_enabled: true },
      ),
    ).toThrow('tenant-wide finance role');
    expect(svc.upsert).not.toHaveBeenCalled();
  });
});
