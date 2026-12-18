import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PlatformController } from './platform.controller';
import { PlatformPoliciesController } from './platform-policies.controller';
import { PlatformService } from './platform.service';
import { PlatformSettingsJsonService } from './platform-settings-json.service';
import { PlatformWebhookTestService } from './platform-webhook-test.service';
import { PlatformIntegrationHealthService } from './platform-integration-health.service';
import { PlatformPublicSettingsService } from './platform-public-settings.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { expectRefusal, fixture } from '../auth/refusal-proof.spec-helper';

describe('PlatformController', () => {
  const organizationScope = {
    tenantWide: false,
    organizationIds: ['school-1'],
  };
  // Policy endpoints moved to PlatformPoliciesController (god-files split);
  // merged below so the existing controller.<policyMethod>() tests pass.
  let controller: PlatformController & PlatformPoliciesController;

  const mockPlatformService = {
    getPlatformStats: jest.fn(),
    getPlatformRevenue: jest.fn(),
    getPlatformMetrics: jest.fn(),
    getPaymentIssues: jest.fn(),
    getQuotaBreaches: jest.fn(),
    getPolicies: jest.fn(),
    createPolicy: jest.fn(),
    updatePolicy: jest.fn(),
    deletePolicy: jest.fn(),
  };

  const mockSettingsJson = {
    getValue: jest.fn(),
    setValue: jest.fn(),
  };

  const mockIntegrationHealth = {
    getHealth: jest.fn(),
  };

  const mockWebhookTest = {
    testWebhook: jest.fn(),
  };

  const mockPublicSettings = {
    getStripeSettings: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlatformController, PlatformPoliciesController],
      providers: [
        { provide: PlatformService, useValue: mockPlatformService },
        { provide: PlatformSettingsJsonService, useValue: mockSettingsJson },
        { provide: PlatformWebhookTestService, useValue: mockWebhookTest },
        {
          provide: PlatformIntegrationHealthService,
          useValue: mockIntegrationHealth,
        },
        {
          provide: PlatformPublicSettingsService,
          useValue: mockPublicSettings,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const _baseCtrl = module.get<PlatformController>(PlatformController);
    const _policiesCtrl = module.get<PlatformPoliciesController>(
      PlatformPoliciesController,
    );
    controller = Object.assign(
      Object.create(null),
      _baseCtrl,
      _policiesCtrl,
    ) as PlatformController & PlatformPoliciesController;
    for (const ctrl of [_baseCtrl, _policiesCtrl]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getStripeSettings', () => {
    it('returns the platform publishable key + enabled flag from the public-settings service', () => {
      const settings = { enabled: true, publishable_key: 'pk_live_abc' };
      mockPublicSettings.getStripeSettings.mockReturnValue(settings);
      const result = controller.getStripeSettings();
      expect(result).toEqual(settings);
      expect(mockPublicSettings.getStripeSettings).toHaveBeenCalled();
    });
  });

  describe('getPlatformStats', () => {
    it('should return platform statistics', async () => {
      const stats = { tenants: 10, users: 500 };
      mockPlatformService.getPlatformStats.mockResolvedValue(stats);
      const result = await controller.getPlatformStats();
      expect(result).toEqual(stats);
      expect(mockPlatformService.getPlatformStats).toHaveBeenCalled();
    });

    it('should propagate service errors', async () => {
      mockPlatformService.getPlatformStats.mockRejectedValue(
        new Error('DB error'),
      );
      await expect(controller.getPlatformStats()).rejects.toThrow('DB error');
    });
  });

  describe('getPlatformRevenue', () => {
    it('should pass startDate and endDate to service', async () => {
      const revenue = { revenue: '50000.00', currency: 'KES' };
      mockPlatformService.getPlatformRevenue.mockResolvedValue(revenue);
      const result = await controller.getPlatformRevenue(
        '2026-01-01',
        '2026-03-31',
      );
      expect(result).toEqual(revenue);
      expect(mockPlatformService.getPlatformRevenue).toHaveBeenCalledWith(
        '2026-01-01',
        '2026-03-31',
      );
    });
  });

  describe('getPlatformMetrics', () => {
    it('should return platform metrics', async () => {
      mockPlatformService.getPlatformMetrics.mockResolvedValue({
        mrr: '10000.00',
      });
      const result = await controller.getPlatformMetrics();
      expect(result).toEqual({ mrr: '10000.00' });
    });
  });

  describe('getPaymentIssues', () => {
    it('should return payment issues', async () => {
      mockPlatformService.getPaymentIssues.mockResolvedValue([]);
      const result = await controller.getPaymentIssues();
      expect(result).toEqual([]);
    });
  });

  describe('getQuotaBreaches', () => {
    it('should return quota breaches', () => {
      mockPlatformService.getQuotaBreaches.mockReturnValue([]);
      const result = controller.getQuotaBreaches();
      expect(result).toEqual([]);
    });
  });

  describe('testWebhook', () => {
    it('passes tenant_id from request user and webhook id to the service', async () => {
      const outcome = { ok: true, status: 200, latencyMs: 42 };
      mockWebhookTest.testWebhook.mockResolvedValue(outcome);
      const req = {
        user: { tenant_id: 'tenant-1' },
        organizationScope,
      } as any;
      const result = await controller.testWebhook('wh-1', req);
      expect(result).toEqual(outcome);
      expect(mockWebhookTest.testWebhook).toHaveBeenCalledWith(
        'tenant-1',
        'wh-1',
      );
    });

    it('uses the global namespace when tenant_id is missing', async () => {
      mockWebhookTest.testWebhook.mockResolvedValue({
        ok: false,
        latencyMs: 1,
      });
      const req = { user: {} } as any;
      await controller.testWebhook('wh-2', req);
      expect(mockWebhookTest.testWebhook).toHaveBeenCalledWith(null, 'wh-2');
    });
  });

  describe('getPolicies', () => {
    it('should pass tenant_id from request user', async () => {
      const policies = [{ id: 'pol-1' }];
      mockPlatformService.getPolicies.mockResolvedValue(policies);
      const req = {
        user: { tenant_id: 'tenant-1' },
        organizationScope,
      } as any;
      const result = await controller.getPolicies(req);
      expect(result).toEqual(policies);
      expect(mockPlatformService.getPolicies).toHaveBeenCalledWith(
        'tenant-1',
        organizationScope,
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockPlatformService.getPolicies.mockResolvedValue([]);
      const req = { user: {} } as any;
      await expect(async () =>
        controller.getPolicies(req),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPlatformService.getPolicies).not.toHaveBeenCalled();
    });
  });

  describe('createPolicy', () => {
    it('should pass tenantId, userId, and dto to service', async () => {
      const dto = { title: 'Policy 1' };
      mockPlatformService.createPolicy.mockResolvedValue({ id: 'pol-1' });
      const req = {
        user: { tenant_id: 'tenant-1', sub: 'user-1' },
        organizationScope,
      } as any;
      const result = await controller.createPolicy(dto as any, req);
      expect(result).toEqual({ id: 'pol-1' });
      expect(mockPlatformService.createPolicy).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        dto,
        organizationScope,
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockPlatformService.createPolicy.mockResolvedValue({ id: 'pol-2' });
      const req = { user: {} } as any;
      await expect(async () =>
        controller.createPolicy({ title: 'P' }, req),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPlatformService.createPolicy).not.toHaveBeenCalled();
    });
  });

  describe('updatePolicy', () => {
    it('should update a policy by id, scoped to the caller tenant', async () => {
      mockPlatformService.updatePolicy.mockResolvedValue({
        id: 'pol-1',
        title: 'Updated',
      });
      const req = {
        user: { tenant_id: 'tenant-1' },
        organizationScope,
      } as any;
      const result = await controller.updatePolicy(
        'pol-1',
        { title: 'Updated' } as any,
        req,
      );
      expect(result).toEqual({ id: 'pol-1', title: 'Updated' });
      expect(mockPlatformService.updatePolicy).toHaveBeenCalledWith(
        'pol-1',
        'tenant-1',
        { title: 'Updated' },
        organizationScope,
      );
    });
  });

  describe('deletePolicy', () => {
    it('should delete a policy by id, scoped to the caller tenant', async () => {
      mockPlatformService.deletePolicy.mockResolvedValue({ success: true });
      const req = {
        user: { tenant_id: 'tenant-1' },
        organizationScope,
      } as any;
      const result = await controller.deletePolicy('pol-1', req);
      expect(result).toEqual({ success: true });
      expect(mockPlatformService.deletePolicy).toHaveBeenCalledWith(
        'pol-1',
        'tenant-1',
        organizationScope,
      );
    });
  });

  // ========== BRANCH COVERAGE ==========
  it('getPolicies — user absent', async () => {
    await expectRefusal(
      {
        mockPlatformService,
        mockSettingsJson,
        mockIntegrationHealth,
        mockWebhookTest,
        mockPublicSettings,
      },
      () => controller.getPolicies(fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });
  it('getPolicies — falsy tenant/sub', async () => {
    await expectRefusal(
      {
        mockPlatformService,
        mockSettingsJson,
        mockIntegrationHealth,
        mockWebhookTest,
        mockPublicSettings,
      },
      () =>
        controller.getPolicies(fixture({ user: { sub: '', tenant_id: '' } })),
      ForbiddenException,
      'Tenant context required',
    );
  });
  it('createPolicy — user absent', async () => {
    await expectRefusal(
      {
        mockPlatformService,
        mockSettingsJson,
        mockIntegrationHealth,
        mockWebhookTest,
        mockPublicSettings,
      },
      () => controller.createPolicy(fixture({}), fixture({})),
      ForbiddenException,
      'Tenant context required',
    );
  });
  it('createPolicy — falsy tenant/sub', async () => {
    await expectRefusal(
      {
        mockPlatformService,
        mockSettingsJson,
        mockIntegrationHealth,
        mockWebhookTest,
        mockPublicSettings,
      },
      () =>
        controller.createPolicy(
          fixture({}),
          fixture({ user: { sub: '', tenant_id: '' } }),
        ),
      ForbiddenException,
      'Tenant context required',
    );
  });

  describe('platform settings (durable key/value JSON)', () => {
    it('getSettingsValue passes tenant_id + key to the service', async () => {
      mockSettingsJson.getValue.mockResolvedValue([{ id: 'b1' }]);
      const req = { user: { tenant_id: 'tenant-1' } } as any;
      const result = await controller.getSettingsValue('backup_history', req);
      expect(result).toEqual([{ id: 'b1' }]);
      expect(mockSettingsJson.getValue).toHaveBeenCalledWith(
        'tenant-1',
        'backup_history',
      );
    });

    it('getSettingsValue uses global scope when tenant_id is missing', async () => {
      mockSettingsJson.getValue.mockResolvedValue(null);
      await controller.getSettingsValue('contracts', { user: {} } as any);
      expect(mockSettingsJson.getValue).toHaveBeenCalledWith(null, 'contracts');
    });

    it('saveSettingsValue persists the dto value for the tenant', async () => {
      mockSettingsJson.setValue.mockResolvedValue({ success: true });
      const req = { user: { tenant_id: 'tenant-1' } } as any;
      const dto = { value: [{ id: 'c1' }] };
      const result = await controller.saveSettingsValue('contracts', dto, req);
      expect(result).toEqual({ success: true });
      expect(mockSettingsJson.setValue).toHaveBeenCalledWith(
        'tenant-1',
        'contracts',
        [{ id: 'c1' }],
      );
    });

    it('saveSettingsValue preserves a canonical null-tenant platform admin', async () => {
      mockSettingsJson.setValue.mockResolvedValue({ success: true });

      await controller.saveSettingsValue('backup_history', { value: [] }, {
        user: { tenant_id: null },
      } as any);

      expect(mockSettingsJson.setValue).toHaveBeenCalledWith(
        null,
        'backup_history',
        [],
      );
    });
  });

  describe('integration health', () => {
    it('getIntegrationHealth returns the probe results', async () => {
      const health = [{ id: 'supabase', status: 'operational' }];
      mockIntegrationHealth.getHealth.mockResolvedValue(health);
      const result = await controller.getIntegrationHealth();
      expect(result).toEqual(health);
      expect(mockIntegrationHealth.getHealth).toHaveBeenCalled();
    });
  });
});
