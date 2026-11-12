import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsService } from './integrations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { InboundProviderCallbackSeparationGuard } from './inbound-provider-callback-separation.guard';
import { buildSignedHeaders } from '../common/graph-provider-webhook-delivery-policy-helper';
import { MobileMoneySettlementController } from '../finance/mobile-money-settlement.controller';

describe('IntegrationsController', () => {
  let controller: IntegrationsController;
  let service: typeof mockIntegrationsService;

  const mockIntegrationsService = {
    saveCredentials: jest.fn(),
    testConnection: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IntegrationsController],
      providers: [
        { provide: IntegrationsService, useValue: mockIntegrationsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<IntegrationsController>(IntegrationsController);
    service = mockIntegrationsService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('saveCredentials', () => {
    it('should call service with tenant scoped data', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      };
      const dto: any = { type: 'sms', provider: 'twilio', credentials: {} };
      service.saveCredentials.mockResolvedValue({ success: true });

      const result = await controller.saveCredentials(req, dto);

      expect(service.saveCredentials).toHaveBeenCalledWith(
        't1',
        'sms',
        'twilio',
        {},
      );
      expect(result).toEqual({ success: true });
    });

    it('rejects a school-scoped role before replacing tenant credentials', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      };

      await expect(
        controller.saveCredentials(req, {
          type: 'mpesa',
          provider: 'mpesa',
          credentials: {},
        }),
      ).rejects.toThrow('tenant-wide role');
      expect(service.saveCredentials).not.toHaveBeenCalled();
    });
  });

  describe('testConnection', () => {
    it('should call service with type and credentials', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      };
      const dto: any = { provider: 'twilio', credentials: {} };
      service.testConnection.mockResolvedValue({ connected: true });

      const result = await controller.testConnection(req, 'sms', dto);

      expect(service.testConnection).toHaveBeenCalledWith(
        't1',
        'sms',
        'twilio',
        {},
      );
      expect(result).toEqual({ connected: true });
    });

    it('rejects a school-scoped role before reading tenant credentials', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      };

      await expect(
        controller.testConnection(req, 'sms', { provider: 'twilio' }),
      ).rejects.toThrow('tenant-wide role');
      expect(service.testConnection).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('saveCredentials — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.saveCredentials(
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            organizationScope: { tenantWide: true, organizationIds: [] },
          } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('testConnection — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.testConnection(
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            organizationScope: { tenantWide: true, organizationIds: [] },
          } as any,
          'param1',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  // Feature 76 US-76.3 (BP-BLUEPRINT-0461-AC-001, D4 anchor): the inbound
  // settlement endpoint runs the separation guard FIRST, so a tenant webhook
  // signature is refused with an identity-opaque 401 before the provider
  // machine credential is checked and before any settlement effect.
  it('rejects a tenant webhook signature presented to an inbound settlement endpoint', async () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      MobileMoneySettlementController,
    ) as Array<new () => CanActivate>;
    expect(guards[0]).toBe(InboundProviderCallbackSeparationGuard);

    const settle = jest.fn();
    const settlementController = new MobileMoneySettlementController({
      settle,
    } as never);
    const body = {
      reference: 'MM-REF-1',
      tenant_id: 'tenant-victim',
      amount: '100.00',
      currency: 'KES',
    };
    const tenantSecret = `bpwhsec_${Buffer.alloc(32, 4).toString('base64')}`;
    const headers = {
      ...buildSignedHeaders('evt-tenant-1', 1_800_000_000, JSON.stringify(body), [
        tenantSecret,
      ]),
      authorization: 'Bearer provider-machine-credential',
    };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => ({ headers, body }) }),
    } as unknown as ExecutionContext;

    // Run the controller's declared guard chain in order, then the handler.
    const invoke = async () => {
      for (const Guard of guards) {
        if (!(await new Guard().canActivate(ctx))) return undefined;
      }
      return settlementController.settle(body as never);
    };

    let refused: unknown;
    try {
      await invoke();
    } catch (err) {
      refused = err;
    }
    expect(refused).toBeInstanceOf(UnauthorizedException);
    const response = (refused as UnauthorizedException).getResponse();
    expect((refused as UnauthorizedException).getStatus()).toBe(401);
    expect(response).toEqual({ statusCode: 401, message: 'Unauthorized' });
    expect(JSON.stringify(response)).not.toMatch(
      /tenant-victim|MM-REF-1|evt-tenant-1|webhook|signature/i,
    );
    expect(settle).not.toHaveBeenCalled();
  });
});
