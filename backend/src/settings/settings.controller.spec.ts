import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SettingsController } from './settings.controller';
import { SettingsAdminController } from './settings-admin.controller';
import { SettingsIntegrationsController } from './settings-integrations.controller';
import { SettingsService } from './settings.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuditDisclosureGuard } from '../audit/audit-disclosure.guard';

describe('SettingsController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: SettingsController &
    SettingsAdminController &
    SettingsIntegrationsController;

  const mockSettingsService = {
    findAISettings: jest.fn(),
    upsertAISettings: jest.fn(),
    findAISettingsDetailed: jest.fn(),
    updateAISettingsDetailed: jest.fn(),
    findAdmissionNumberSettings: jest.fn(),
    upsertAdmissionNumberSettings: jest.fn(),
    getNextAdmissionNumber: jest.fn(),
    findAllTenants: jest.fn(),
    findSecurityAuditLogs: jest.fn(),
    findAuditLogs: jest.fn(),
    findAcademicYears: jest.fn(),
    findSmsSettings: jest.fn(),
    upsertSmsSettings: jest.fn(),
    findWhatsappSettings: jest.fn(),
    upsertWhatsappSettings: jest.fn(),
    findAllCountries: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        SettingsController,
        SettingsAdminController,
        SettingsIntegrationsController,
      ],
      providers: [{ provide: SettingsService, useValue: mockSettingsService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      // Feature 78 FR-013: the audit-log read route is governed by
      // AuditDisclosureGuard (covered by src/audit/security-audit-fr-*.spec.ts);
      // this controller unit spec exercises handlers, like the guards above.
      .overrideGuard(AuditDisclosureGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const _baseCtrl = module.get<SettingsController>(SettingsController);
    const _adminCtrl = module.get<SettingsAdminController>(
      SettingsAdminController,
    );
    const _intCtrl = module.get<SettingsIntegrationsController>(
      SettingsIntegrationsController,
    );
    controller = Object.assign(
      Object.create(null),
      _baseCtrl,
      _adminCtrl,
      _intCtrl,
    ) as any;
    for (const ctrl of [_baseCtrl, _adminCtrl, _intCtrl]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAISettings', () => {
    it('should call settingsService.findAISettings with tenant_id and feature', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findAISettings.mockResolvedValue([]);
      controller.findAISettings(mockReq, 'chat');
      expect(mockSettingsService.findAISettings).toHaveBeenCalledWith(
        'tenant-1',
        'chat',
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      const mockReq = { user: {} } as any;
      mockSettingsService.findAISettings.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.findAISettings(mockReq)),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findAISettings).not.toHaveBeenCalled();
    });
  });

  describe('upsertAISettings', () => {
    it('should call settingsService.upsertAISettings with correct params', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      const dto = {
        feature_key: 'chat',
        is_enabled: true,
        provider: 'openai',
        model: 'gpt-4',
        settings: {},
        usage_limits: {},
      } as any;
      mockSettingsService.upsertAISettings.mockResolvedValue({});
      controller.upsertAISettings(dto, mockReq);
      expect(mockSettingsService.upsertAISettings).toHaveBeenCalledWith(
        'tenant-1',
        'chat',
        expect.objectContaining({ is_enabled: true }),
      );
    });
  });

  describe('findAISettingsDetailed', () => {
    it('should call settingsService.findAISettingsDetailed with tenant_id', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findAISettingsDetailed.mockResolvedValue(null);
      controller.findAISettingsDetailed(mockReq);
      expect(mockSettingsService.findAISettingsDetailed).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      const mockReq = { user: {} } as any;
      mockSettingsService.findAISettingsDetailed.mockResolvedValue(null);
      await expect(
        Promise.resolve().then(() =>
          controller.findAISettingsDetailed(mockReq),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findAISettingsDetailed).not.toHaveBeenCalled();
    });
  });

  describe('updateAISettingsDetailed', () => {
    it('should call settingsService.updateAISettingsDetailed with tenant_id and dto', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      const dto = { summaries_enabled: true } as any;
      mockSettingsService.updateAISettingsDetailed.mockResolvedValue({});
      controller.updateAISettingsDetailed(dto, mockReq);
      expect(mockSettingsService.updateAISettingsDetailed).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ summaries_enabled: true }),
      );
    });

    it('refuses with 403 when the JWT has no tenant_id (?? branch)', async () => {
      const mockReq = { user: {} } as any;
      mockSettingsService.updateAISettingsDetailed.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.updateAISettingsDetailed({ ocr_enabled: false }, mockReq),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockSettingsService.updateAISettingsDetailed,
      ).not.toHaveBeenCalled();
    });

    it('refuses with 403 when the JWT has no tenant_id (?. branch)', async () => {
      const mockReq = {} as any;
      mockSettingsService.updateAISettingsDetailed.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.updateAISettingsDetailed({}, mockReq),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockSettingsService.updateAISettingsDetailed,
      ).not.toHaveBeenCalled();
    });
  });

  describe('findAISettingsDetailed — req.user undefined (?. branch)', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      const mockReq = {} as any;
      mockSettingsService.findAISettingsDetailed.mockResolvedValue(null);
      await expect(
        Promise.resolve().then(() =>
          controller.findAISettingsDetailed(mockReq),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findAISettingsDetailed).not.toHaveBeenCalled();
    });
  });

  describe('findAdmissionNumberSettings', () => {
    it('should call settingsService.findAdmissionNumberSettings', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findAdmissionNumberSettings.mockResolvedValue({});
      controller.findAdmissionNumberSettings(mockReq);
      expect(
        mockSettingsService.findAdmissionNumberSettings,
      ).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('upsertAdmissionNumberSettings', () => {
    it('should call settingsService.upsertAdmissionNumberSettings', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      const dto = { prefix: 'ADM', padding: 4 } as any;
      mockSettingsService.upsertAdmissionNumberSettings.mockResolvedValue({});
      controller.upsertAdmissionNumberSettings(dto, mockReq);
      expect(
        mockSettingsService.upsertAdmissionNumberSettings,
      ).toHaveBeenCalledWith('tenant-1', dto);
    });
  });

  describe('getNextAdmissionNumber', () => {
    it('should call settingsService.getNextAdmissionNumber', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.getNextAdmissionNumber.mockResolvedValue('ADM-0001');
      controller.getNextAdmissionNumber(mockReq);
      expect(mockSettingsService.getNextAdmissionNumber).toHaveBeenCalledWith(
        'tenant-1',
      );
    });
  });

  describe('findAllTenants', () => {
    it('should call settingsService.findAllTenants', () => {
      mockSettingsService.findAllTenants.mockResolvedValue([]);
      controller.findAllTenants();
      expect(mockSettingsService.findAllTenants).toHaveBeenCalled();
    });
  });

  describe('findSecurityLogs', () => {
    it('should pass parsed limit to service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      controller.findSecurityLogs(mockReq, '50');
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        50,
        undefined,
      );
    });

    it('should default limit to 100 when not provided', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      controller.findSecurityLogs(mockReq);
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        100,
        undefined,
      );
    });
  });

  describe('findAuditLogs', () => {
    it('should pass validated filters and pagination to service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findAuditLogs.mockResolvedValue([]);
      const query = { action: 'login', limit: 25, page: 2 };
      controller.findAuditLogs(mockReq, query);
      expect(mockSettingsService.findAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        query,
        undefined,
      );
    });
  });

  describe('findAcademicYears', () => {
    it('should call settingsService.findAcademicYears', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findAcademicYears.mockResolvedValue([]);
      controller.findAcademicYears(mockReq);
      expect(mockSettingsService.findAcademicYears).toHaveBeenCalledWith(
        'tenant-1',
      );
    });
  });

  describe('SMS settings', () => {
    it('findSmsSettings should call service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findSmsSettings.mockResolvedValue({});
      controller.findSmsSettings(mockReq);
      expect(mockSettingsService.findSmsSettings).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('upsertSmsSettings should call service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.upsertSmsSettings.mockResolvedValue({});
      controller.upsertSmsSettings(
        { provider: 'africastalking' } as any,
        mockReq,
      );
      expect(mockSettingsService.upsertSmsSettings).toHaveBeenCalledWith(
        'tenant-1',
        expect.any(Object),
      );
    });
  });

  describe('M-Pesa settings', () => {});

  describe('WhatsApp settings', () => {
    it('findWhatsappSettings should call service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findWhatsappSettings.mockResolvedValue({});
      controller.findWhatsappSettings(mockReq);
      expect(mockSettingsService.findWhatsappSettings).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('upsertWhatsappSettings should call service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.upsertWhatsappSettings.mockResolvedValue({});
      controller.upsertWhatsappSettings(
        { phone_number_id: '123' } as any,
        mockReq,
      );
      expect(mockSettingsService.upsertWhatsappSettings).toHaveBeenCalledWith(
        'tenant-1',
        expect.any(Object),
      );
    });
  });

  describe('findAllCountries', () => {
    it('should call settingsService.findAllCountries (public endpoint)', () => {
      mockSettingsService.findAllCountries.mockResolvedValue([]);
      controller.findAllCountries();
      expect(mockSettingsService.findAllCountries).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id (refusal paths)
  // =========================================================================
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;

  describe('branch: findAISettings with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockSettingsService.findAISettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.findAISettings(noTenantReq())),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findAISettings).not.toHaveBeenCalled();
    });
  });

  describe('branch: upsertAISettings with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockSettingsService.upsertAISettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.upsertAISettings(
            { feature_key: 'chat', is_enabled: true },
            noTenantReq(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.upsertAISettings).not.toHaveBeenCalled();
    });
  });

  describe('branch: findAdmissionNumberSettings with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockSettingsService.findAdmissionNumberSettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.findAdmissionNumberSettings(noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockSettingsService.findAdmissionNumberSettings,
      ).not.toHaveBeenCalled();
    });
  });

  describe('branch: upsertAdmissionNumberSettings with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockSettingsService.upsertAdmissionNumberSettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.upsertAdmissionNumberSettings({}, noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockSettingsService.upsertAdmissionNumberSettings,
      ).not.toHaveBeenCalled();
    });
  });

  describe('branch: getNextAdmissionNumber with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockSettingsService.getNextAdmissionNumber.mockResolvedValue('001');
      await expect(
        Promise.resolve().then(() =>
          controller.getNextAdmissionNumber(noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.getNextAdmissionNumber).not.toHaveBeenCalled();
    });
  });

  describe('branch: findSecurityLogs with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.findSecurityLogs(noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findSecurityAuditLogs).not.toHaveBeenCalled();
    });
  });

  describe('branch: findSecurityLogs with limit string', () => {
    it('should parse limit', () => {
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      controller.findSecurityLogs({ user: { tenant_id: 't1' } } as any, '50');
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith(
        't1',
        50,
        undefined,
      );
    });
  });

  describe('branch: findAuditLogs with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockSettingsService.findAuditLogs.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.findAuditLogs(noTenantReq())),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findAuditLogs).not.toHaveBeenCalled();
    });
  });

  describe('branch: findAuditLogs with query', () => {
    it('should forward the transformed query', () => {
      mockSettingsService.findAuditLogs.mockResolvedValue([]);
      const query = { limit: 20 };
      controller.findAuditLogs({ user: { tenant_id: 't1' } } as any, query);
      expect(mockSettingsService.findAuditLogs).toHaveBeenCalledWith(
        't1',
        query,
        undefined,
      );
    });
  });

  describe('branch: findAcademicYears with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockSettingsService.findAcademicYears.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.findAcademicYears(noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findAcademicYears).not.toHaveBeenCalled();
    });
  });

  describe('branch: findSmsSettings with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockSettingsService.findSmsSettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.findSmsSettings(noTenantReq())),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findSmsSettings).not.toHaveBeenCalled();
    });
  });

  describe('branch: upsertSmsSettings with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockSettingsService.upsertSmsSettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.upsertSmsSettings({}, noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.upsertSmsSettings).not.toHaveBeenCalled();
    });
  });

  describe('branch: findWhatsappSettings with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockSettingsService.findWhatsappSettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.findWhatsappSettings(noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findWhatsappSettings).not.toHaveBeenCalled();
    });
  });

  describe('branch: upsertWhatsappSettings with no tenant_id', () => {
    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockSettingsService.upsertWhatsappSettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.upsertWhatsappSettings({}, noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.upsertWhatsappSettings).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — req.user entirely undefined (?. chain)
  // =========================================================================
  describe('branch coverage — req.user undefined', () => {
    const reqNoUser = () => ({}) as any;

    it('findAISettings with undefined req.user', async () => {
      mockSettingsService.findAISettings.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.findAISettings(reqNoUser())),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findAISettings).not.toHaveBeenCalled();
    });

    it('upsertAISettings with undefined req.user', async () => {
      mockSettingsService.upsertAISettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.upsertAISettings({ feature_key: 'chat' }, reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.upsertAISettings).not.toHaveBeenCalled();
    });

    it('findAdmissionNumberSettings with undefined req.user', async () => {
      mockSettingsService.findAdmissionNumberSettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.findAdmissionNumberSettings(reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockSettingsService.findAdmissionNumberSettings,
      ).not.toHaveBeenCalled();
    });

    it('upsertAdmissionNumberSettings with undefined req.user', async () => {
      mockSettingsService.upsertAdmissionNumberSettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.upsertAdmissionNumberSettings({}, reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockSettingsService.upsertAdmissionNumberSettings,
      ).not.toHaveBeenCalled();
    });

    it('getNextAdmissionNumber with undefined req.user', async () => {
      mockSettingsService.getNextAdmissionNumber.mockResolvedValue('ADM-001');
      await expect(
        Promise.resolve().then(() =>
          controller.getNextAdmissionNumber(reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.getNextAdmissionNumber).not.toHaveBeenCalled();
    });

    it('findAcademicYears with undefined req.user', async () => {
      mockSettingsService.findAcademicYears.mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() => controller.findAcademicYears(reqNoUser())),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findAcademicYears).not.toHaveBeenCalled();
    });

    it('findSmsSettings with undefined req.user', async () => {
      mockSettingsService.findSmsSettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() => controller.findSmsSettings(reqNoUser())),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findSmsSettings).not.toHaveBeenCalled();
    });

    it('upsertSmsSettings with undefined req.user', async () => {
      mockSettingsService.upsertSmsSettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.upsertSmsSettings({}, reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.upsertSmsSettings).not.toHaveBeenCalled();
    });

    it('findWhatsappSettings with undefined req.user', async () => {
      mockSettingsService.findWhatsappSettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.findWhatsappSettings(reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.findWhatsappSettings).not.toHaveBeenCalled();
    });

    it('upsertWhatsappSettings with undefined req.user', async () => {
      mockSettingsService.upsertWhatsappSettings.mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.upsertWhatsappSettings({}, reqNoUser()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockSettingsService.upsertWhatsappSettings).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — findSecurityLogs limit ternary
  // =========================================================================
  describe('branch coverage — findSecurityLogs limit ternary', () => {
    it('should parse limit when provided', () => {
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      controller.findSecurityLogs(mockReq, '50');
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        50,
        undefined,
      );
    });

    it('should default to 100 when limit not provided', () => {
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      controller.findSecurityLogs(mockReq);
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        100,
        undefined,
      );
    });

    it('should default to 100 when limit is undefined', () => {
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      controller.findSecurityLogs(mockReq, undefined);
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        100,
        undefined,
      );
    });
  });

  // =========================================================================
  // Branch coverage — findAuditLogs query forwarding
  // =========================================================================
  describe('branch coverage — findAuditLogs query forwarding', () => {
    it('should forward query when provided', () => {
      mockSettingsService.findAuditLogs.mockResolvedValue([]);
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      const query = { limit: 25 };
      controller.findAuditLogs(mockReq, query);
      expect(mockSettingsService.findAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        query,
        undefined,
      );
    });

    it('should default to an empty query when none is provided', () => {
      mockSettingsService.findAuditLogs.mockResolvedValue([]);
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      controller.findAuditLogs(mockReq);
      expect(mockSettingsService.findAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        {},
        undefined,
      );
    });
  });

  // =========================================================================
  // Branch coverage — findAllCountries (no auth)
  // =========================================================================
  describe('branch coverage — findAllCountries', () => {
    it('should call findAllCountries without auth', () => {
      mockSettingsService.findAllCountries.mockResolvedValue([{ code: 'KE' }]);
      controller.findAllCountries();
      expect(mockSettingsService.findAllCountries).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — findAllTenants
  // =========================================================================
  describe('branch coverage — findAllTenants', () => {
    it('should call findAllTenants', () => {
      mockSettingsService.findAllTenants.mockResolvedValue([]);
      controller.findAllTenants();
      expect(mockSettingsService.findAllTenants).toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  // A request with no user, or with an empty tenant/actor, must be refused
  // before any service (and so any service_role Prisma query) runs.
  async function expectRefusedWithoutServiceCall(
    invoke: () => unknown,
    refusal: abstract new (...args: never[]) => Error = ForbiddenException,
  ): Promise<void> {
    await expect((async () => invoke())()).rejects.toThrow(refusal);
    for (const fn of Object.values(mockSettingsService)) {
      expect(fn).not.toHaveBeenCalled();
    }
  }

  it('findAISettings — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAISettings({} as any, undefined as any),
    );
  });

  it('findAISettings — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAISettings(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        undefined as any,
      ),
    );
  });

  it('upsertAISettings — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertAISettings({} as any, {} as any),
    );
  });

  it('upsertAISettings — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertAISettings(
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('findAdmissionNumberSettings — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAdmissionNumberSettings({} as any),
    );
  });

  it('findAdmissionNumberSettings — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAdmissionNumberSettings({
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('upsertAdmissionNumberSettings — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertAdmissionNumberSettings({} as any, {} as any),
    );
  });

  it('upsertAdmissionNumberSettings — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertAdmissionNumberSettings(
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('getNextAdmissionNumber — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getNextAdmissionNumber({} as any),
    );
  });

  it('getNextAdmissionNumber — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getNextAdmissionNumber({
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('findSecurityLogs — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findSecurityLogs({} as any, undefined as any),
    );
  });

  it('findSecurityLogs — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findSecurityLogs(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        undefined as any,
      ),
    );
  });

  it('findAuditLogs — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAuditLogs({} as any, undefined as any),
    );
  });

  it('findAuditLogs — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAuditLogs(
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        undefined as any,
      ),
    );
  });

  it('findAcademicYears — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAcademicYears({} as any),
    );
  });

  it('findAcademicYears — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAcademicYears({
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('findSmsSettings — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findSmsSettings({} as any),
    );
  });

  it('findSmsSettings — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findSmsSettings({
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('upsertSmsSettings — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertSmsSettings({} as any, {} as any),
    );
  });

  it('upsertSmsSettings — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertSmsSettings(
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  it('findWhatsappSettings — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findWhatsappSettings({} as any),
    );
  });

  it('findWhatsappSettings — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findWhatsappSettings({
        user: { sub: '', tenant_id: '', id: '', tenantId: '' },
      } as any),
    );
  });

  it('upsertWhatsappSettings — user absent', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertWhatsappSettings({} as any, {} as any),
    );
  });

  it('upsertWhatsappSettings — falsy tenant/sub', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertWhatsappSettings(
        {} as any,
        { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
      ),
    );
  });

  // ========== BRANCH COVERAGE NULL-CALL SWEEP ==========

  it('findAISettings null', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAISettings({} as any),
    );
  });
  it('findAISettings user-empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAISettings({ user: {} } as any),
    );
  });
  it('upsertAISettings null', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertAISettings({} as any, {} as any),
    );
  });
  it('upsertAISettings user-empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertAISettings({} as any, { user: {} } as any),
    );
  });
  it('findAdmissionNumberSettings null', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAdmissionNumberSettings({} as any),
    );
  });
  it('findAdmissionNumberSettings user-empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAdmissionNumberSettings({ user: {} } as any),
    );
  });
  it('upsertAdmissionNumberSettings null', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertAdmissionNumberSettings({} as any, {} as any),
    );
  });
  it('upsertAdmissionNumberSettings user-empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertAdmissionNumberSettings({} as any, { user: {} } as any),
    );
  });
  it('getNextAdmissionNumber null', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getNextAdmissionNumber({} as any),
    );
  });
  it('getNextAdmissionNumber user-empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.getNextAdmissionNumber({ user: {} } as any),
    );
  });
  it('findAllTenants null', async () => {
    // Takes no request: a plain delegation whose access is decided by the
    // route guards, so it returns exactly what the service returns.
    mockSettingsService.findAllTenants.mockResolvedValue([{ id: 'row-1' }]);
    await expect(controller.findAllTenants()).resolves.toEqual([
      { id: 'row-1' },
    ]);
    expect(mockSettingsService.findAllTenants).toHaveBeenCalledWith();
  });
  it('findSecurityLogs null', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findSecurityLogs({} as any),
    );
  });
  it('findSecurityLogs user-empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findSecurityLogs({ user: {} } as any),
    );
  });
  it('findAuditLogs null', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAuditLogs({} as any),
    );
  });
  it('findAuditLogs user-empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAuditLogs({ user: {} } as any),
    );
  });
  it('findAcademicYears null', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAcademicYears({} as any),
    );
  });
  it('findAcademicYears user-empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findAcademicYears({ user: {} } as any),
    );
  });
  it('findSmsSettings null', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findSmsSettings({} as any),
    );
  });
  it('findSmsSettings user-empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findSmsSettings({ user: {} } as any),
    );
  });
  it('upsertSmsSettings null', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertSmsSettings({} as any, {} as any),
    );
  });
  it('upsertSmsSettings user-empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertSmsSettings({} as any, { user: {} } as any),
    );
  });
  it('findWhatsappSettings null', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findWhatsappSettings({} as any),
    );
  });
  it('findWhatsappSettings user-empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.findWhatsappSettings({ user: {} } as any),
    );
  });
  it('upsertWhatsappSettings null', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertWhatsappSettings({} as any, {} as any),
    );
  });
  it('upsertWhatsappSettings user-empty', async () => {
    await expectRefusedWithoutServiceCall(() =>
      controller.upsertWhatsappSettings({} as any, { user: {} } as any),
    );
  });
  it('findAllCountries null', async () => {
    // Takes no request: a plain delegation whose access is decided by the
    // route guards, so it returns exactly what the service returns.
    mockSettingsService.findAllCountries.mockResolvedValue([{ id: 'row-1' }]);
    await expect(controller.findAllCountries()).resolves.toEqual([
      { id: 'row-1' },
    ]);
    expect(mockSettingsService.findAllCountries).toHaveBeenCalledWith();
  });
});
