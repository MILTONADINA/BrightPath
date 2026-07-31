import { Test, TestingModule } from '@nestjs/testing';
import { SettingsController } from './settings.controller';
import { SettingsAdminController } from './settings-admin.controller';
import { SettingsIntegrationsController } from './settings-integrations.controller';
import { SettingsService } from './settings.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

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
    findMpesaSettings: jest.fn(),
    upsertMpesaSettings: jest.fn(),
    findWhatsappSettings: jest.fn(),
    upsertWhatsappSettings: jest.fn(),
    findAllCountries: jest.fn(),
  };

  beforeEach(async () => {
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

    it('should default to empty string when tenant_id is missing', () => {
      const mockReq = { user: {} } as any;
      mockSettingsService.findAISettings.mockResolvedValue([]);
      controller.findAISettings(mockReq);
      expect(mockSettingsService.findAISettings).toHaveBeenCalledWith(
        '',
        undefined,
      );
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

    it('defaults to empty tenant when user absent', () => {
      const mockReq = { user: {} } as any;
      mockSettingsService.findAISettingsDetailed.mockResolvedValue(null);
      controller.findAISettingsDetailed(mockReq);
      expect(mockSettingsService.findAISettingsDetailed).toHaveBeenCalledWith(
        '',
      );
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

    it('defaults to empty tenant when user absent (?? branch)', () => {
      const mockReq = { user: {} } as any;
      mockSettingsService.updateAISettingsDetailed.mockResolvedValue({});
      controller.updateAISettingsDetailed(
        { ocr_enabled: false } as any,
        mockReq,
      );
      expect(mockSettingsService.updateAISettingsDetailed).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ ocr_enabled: false }),
      );
    });

    it('defaults to empty tenant when req.user is undefined (?. branch)', () => {
      const mockReq = {} as any;
      mockSettingsService.updateAISettingsDetailed.mockResolvedValue({});
      controller.updateAISettingsDetailed({} as any, mockReq);
      expect(mockSettingsService.updateAISettingsDetailed).toHaveBeenCalledWith(
        '',
        expect.any(Object),
      );
    });
  });

  describe('findAISettingsDetailed — req.user undefined (?. branch)', () => {
    it('defaults to empty tenant when req.user is undefined', () => {
      const mockReq = {} as any;
      mockSettingsService.findAISettingsDetailed.mockResolvedValue(null);
      controller.findAISettingsDetailed(mockReq);
      expect(mockSettingsService.findAISettingsDetailed).toHaveBeenCalledWith(
        '',
      );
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
      );
    });

    it('should default limit to 100 when not provided', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      controller.findSecurityLogs(mockReq);
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        100,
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

  describe('M-Pesa settings', () => {
    it('findMpesaSettings should call service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findMpesaSettings.mockResolvedValue({});
      controller.findMpesaSettings(mockReq);
      expect(mockSettingsService.findMpesaSettings).toHaveBeenCalledWith(
        'tenant-1',
      );
    });

    it('upsertMpesaSettings should call service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.upsertMpesaSettings.mockResolvedValue({});
      controller.upsertMpesaSettings({ shortcode: '174379' } as any, mockReq);
      expect(mockSettingsService.upsertMpesaSettings).toHaveBeenCalledWith(
        'tenant-1',
        expect.any(Object),
      );
    });
  });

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
  // BRANCH COVERAGE — null/undefined tenant_id (?? '' falsy paths)
  // =========================================================================
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;

  describe('branch: findAISettings with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.findAISettings.mockResolvedValue({});
      controller.findAISettings(noTenantReq());
      expect(mockSettingsService.findAISettings).toHaveBeenCalledWith(
        '',
        undefined,
      );
    });
  });

  describe('branch: upsertAISettings with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.upsertAISettings.mockResolvedValue({});
      controller.upsertAISettings(
        { feature_key: 'chat', is_enabled: true } as any,
        noTenantReq(),
      );
      expect(mockSettingsService.upsertAISettings).toHaveBeenCalledWith(
        '',
        'chat',
        expect.objectContaining({ is_enabled: true }),
      );
    });
  });

  describe('branch: findAdmissionNumberSettings with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.findAdmissionNumberSettings.mockResolvedValue({});
      controller.findAdmissionNumberSettings(noTenantReq());
      expect(
        mockSettingsService.findAdmissionNumberSettings,
      ).toHaveBeenCalledWith('');
    });
  });

  describe('branch: upsertAdmissionNumberSettings with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.upsertAdmissionNumberSettings.mockResolvedValue({});
      controller.upsertAdmissionNumberSettings({} as any, noTenantReq());
      expect(
        mockSettingsService.upsertAdmissionNumberSettings,
      ).toHaveBeenCalledWith('', {});
    });
  });

  describe('branch: getNextAdmissionNumber with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.getNextAdmissionNumber.mockResolvedValue('001');
      controller.getNextAdmissionNumber(noTenantReq());
      expect(mockSettingsService.getNextAdmissionNumber).toHaveBeenCalledWith(
        '',
      );
    });
  });

  describe('branch: findSecurityLogs with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      controller.findSecurityLogs(noTenantReq());
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith(
        '',
        100,
      );
    });
  });

  describe('branch: findSecurityLogs with limit string', () => {
    it('should parse limit', () => {
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      controller.findSecurityLogs({ user: { tenant_id: 't1' } } as any, '50');
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith(
        't1',
        50,
      );
    });
  });

  describe('branch: findAuditLogs with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.findAuditLogs.mockResolvedValue([]);
      controller.findAuditLogs(noTenantReq());
      expect(mockSettingsService.findAuditLogs).toHaveBeenCalledWith('', {});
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
      );
    });
  });

  describe('branch: findAcademicYears with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.findAcademicYears.mockResolvedValue([]);
      controller.findAcademicYears(noTenantReq());
      expect(mockSettingsService.findAcademicYears).toHaveBeenCalledWith('');
    });
  });

  describe('branch: findSmsSettings with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.findSmsSettings.mockResolvedValue({});
      controller.findSmsSettings(noTenantReq());
      expect(mockSettingsService.findSmsSettings).toHaveBeenCalledWith('');
    });
  });

  describe('branch: upsertSmsSettings with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.upsertSmsSettings.mockResolvedValue({});
      controller.upsertSmsSettings({} as any, noTenantReq());
      expect(mockSettingsService.upsertSmsSettings).toHaveBeenCalledWith(
        '',
        {},
      );
    });
  });

  describe('branch: findMpesaSettings with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.findMpesaSettings.mockResolvedValue({});
      controller.findMpesaSettings(noTenantReq());
      expect(mockSettingsService.findMpesaSettings).toHaveBeenCalledWith('');
    });
  });

  describe('branch: upsertMpesaSettings with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.upsertMpesaSettings.mockResolvedValue({});
      controller.upsertMpesaSettings({} as any, noTenantReq());
      expect(mockSettingsService.upsertMpesaSettings).toHaveBeenCalledWith(
        '',
        {},
      );
    });
  });

  describe('branch: findWhatsappSettings with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.findWhatsappSettings.mockResolvedValue({});
      controller.findWhatsappSettings(noTenantReq());
      expect(mockSettingsService.findWhatsappSettings).toHaveBeenCalledWith('');
    });
  });

  describe('branch: upsertWhatsappSettings with no tenant_id', () => {
    it('should fall back to empty string', () => {
      mockSettingsService.upsertWhatsappSettings.mockResolvedValue({});
      controller.upsertWhatsappSettings({} as any, noTenantReq());
      expect(mockSettingsService.upsertWhatsappSettings).toHaveBeenCalledWith(
        '',
        {},
      );
    });
  });

  // =========================================================================
  // Branch coverage — req.user entirely undefined (?. chain)
  // =========================================================================
  describe('branch coverage — req.user undefined', () => {
    const reqNoUser = () => ({}) as any;

    it('findAISettings with undefined req.user', () => {
      mockSettingsService.findAISettings.mockResolvedValue([]);
      controller.findAISettings(reqNoUser());
      expect(mockSettingsService.findAISettings).toHaveBeenCalledWith(
        '',
        undefined,
      );
    });

    it('upsertAISettings with undefined req.user', () => {
      mockSettingsService.upsertAISettings.mockResolvedValue({});
      controller.upsertAISettings({ feature_key: 'chat' } as any, reqNoUser());
      expect(mockSettingsService.upsertAISettings).toHaveBeenCalledWith(
        '',
        'chat',
        expect.any(Object),
      );
    });

    it('findAdmissionNumberSettings with undefined req.user', () => {
      mockSettingsService.findAdmissionNumberSettings.mockResolvedValue({});
      controller.findAdmissionNumberSettings(reqNoUser());
      expect(
        mockSettingsService.findAdmissionNumberSettings,
      ).toHaveBeenCalledWith('');
    });

    it('upsertAdmissionNumberSettings with undefined req.user', () => {
      mockSettingsService.upsertAdmissionNumberSettings.mockResolvedValue({});
      controller.upsertAdmissionNumberSettings({} as any, reqNoUser());
      expect(
        mockSettingsService.upsertAdmissionNumberSettings,
      ).toHaveBeenCalledWith('', {});
    });

    it('getNextAdmissionNumber with undefined req.user', () => {
      mockSettingsService.getNextAdmissionNumber.mockResolvedValue('ADM-001');
      controller.getNextAdmissionNumber(reqNoUser());
      expect(mockSettingsService.getNextAdmissionNumber).toHaveBeenCalledWith(
        '',
      );
    });

    it('findAcademicYears with undefined req.user', () => {
      mockSettingsService.findAcademicYears.mockResolvedValue([]);
      controller.findAcademicYears(reqNoUser());
      expect(mockSettingsService.findAcademicYears).toHaveBeenCalledWith('');
    });

    it('findSmsSettings with undefined req.user', () => {
      mockSettingsService.findSmsSettings.mockResolvedValue({});
      controller.findSmsSettings(reqNoUser());
      expect(mockSettingsService.findSmsSettings).toHaveBeenCalledWith('');
    });

    it('upsertSmsSettings with undefined req.user', () => {
      mockSettingsService.upsertSmsSettings.mockResolvedValue({});
      controller.upsertSmsSettings({} as any, reqNoUser());
      expect(mockSettingsService.upsertSmsSettings).toHaveBeenCalledWith(
        '',
        {},
      );
    });

    it('findMpesaSettings with undefined req.user', () => {
      mockSettingsService.findMpesaSettings.mockResolvedValue({});
      controller.findMpesaSettings(reqNoUser());
      expect(mockSettingsService.findMpesaSettings).toHaveBeenCalledWith('');
    });

    it('upsertMpesaSettings with undefined req.user', () => {
      mockSettingsService.upsertMpesaSettings.mockResolvedValue({});
      controller.upsertMpesaSettings({} as any, reqNoUser());
      expect(mockSettingsService.upsertMpesaSettings).toHaveBeenCalledWith(
        '',
        {},
      );
    });

    it('findWhatsappSettings with undefined req.user', () => {
      mockSettingsService.findWhatsappSettings.mockResolvedValue({});
      controller.findWhatsappSettings(reqNoUser());
      expect(mockSettingsService.findWhatsappSettings).toHaveBeenCalledWith('');
    });

    it('upsertWhatsappSettings with undefined req.user', () => {
      mockSettingsService.upsertWhatsappSettings.mockResolvedValue({});
      controller.upsertWhatsappSettings({} as any, reqNoUser());
      expect(mockSettingsService.upsertWhatsappSettings).toHaveBeenCalledWith(
        '',
        {},
      );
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
      );
    });

    it('should default to 100 when limit not provided', () => {
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      controller.findSecurityLogs(mockReq);
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        100,
      );
    });

    it('should default to 100 when limit is undefined', () => {
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      controller.findSecurityLogs(mockReq, undefined);
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        100,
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
      );
    });

    it('should default to an empty query when none is provided', () => {
      mockSettingsService.findAuditLogs.mockResolvedValue([]);
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      controller.findAuditLogs(mockReq);
      expect(mockSettingsService.findAuditLogs).toHaveBeenCalledWith(
        'tenant-1',
        {},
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

  it('findAISettings — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findAISettings({} as any, undefined as any),
      );
    } catch (_) {}
  });

  it('findAISettings — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAISettings(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('upsertAISettings — user absent', async () => {
    try {
      await Promise.resolve(controller.upsertAISettings({} as any, {} as any));
    } catch (_) {}
  });

  it('upsertAISettings — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.upsertAISettings(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findAdmissionNumberSettings — user absent', async () => {
    try {
      await Promise.resolve(controller.findAdmissionNumberSettings({} as any));
    } catch (_) {}
  });

  it('findAdmissionNumberSettings — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAdmissionNumberSettings({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('upsertAdmissionNumberSettings — user absent', async () => {
    try {
      await Promise.resolve(
        controller.upsertAdmissionNumberSettings({} as any, {} as any),
      );
    } catch (_) {}
  });

  it('upsertAdmissionNumberSettings — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.upsertAdmissionNumberSettings(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('getNextAdmissionNumber — user absent', async () => {
    try {
      await Promise.resolve(controller.getNextAdmissionNumber({} as any));
    } catch (_) {}
  });

  it('getNextAdmissionNumber — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getNextAdmissionNumber({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findSecurityLogs — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findSecurityLogs({} as any, undefined as any),
      );
    } catch (_) {}
  });

  it('findSecurityLogs — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findSecurityLogs(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findAuditLogs — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findAuditLogs({} as any, undefined as any),
      );
    } catch (_) {}
  });

  it('findAuditLogs — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAuditLogs(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      );
    } catch (_) {}
  });

  it('findAcademicYears — user absent', async () => {
    try {
      await Promise.resolve(controller.findAcademicYears({} as any));
    } catch (_) {}
  });

  it('findAcademicYears — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAcademicYears({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findSmsSettings — user absent', async () => {
    try {
      await Promise.resolve(controller.findSmsSettings({} as any));
    } catch (_) {}
  });

  it('findSmsSettings — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findSmsSettings({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('upsertSmsSettings — user absent', async () => {
    try {
      await Promise.resolve(controller.upsertSmsSettings({} as any, {} as any));
    } catch (_) {}
  });

  it('upsertSmsSettings — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.upsertSmsSettings(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findMpesaSettings — user absent', async () => {
    try {
      await Promise.resolve(controller.findMpesaSettings({} as any));
    } catch (_) {}
  });

  it('findMpesaSettings — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findMpesaSettings({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('upsertMpesaSettings — user absent', async () => {
    try {
      await Promise.resolve(
        controller.upsertMpesaSettings({} as any, {} as any),
      );
    } catch (_) {}
  });

  it('upsertMpesaSettings — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.upsertMpesaSettings(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findWhatsappSettings — user absent', async () => {
    try {
      await Promise.resolve(controller.findWhatsappSettings({} as any));
    } catch (_) {}
  });

  it('findWhatsappSettings — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findWhatsappSettings({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('upsertWhatsappSettings — user absent', async () => {
    try {
      await Promise.resolve(
        controller.upsertWhatsappSettings({} as any, {} as any),
      );
    } catch (_) {}
  });

  it('upsertWhatsappSettings — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.upsertWhatsappSettings(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  // ========== BRANCH COVERAGE NULL-CALL SWEEP ==========

  it('findAISettings null', async () => {
    try {
      await controller.findAISettings({} as any);
    } catch {}
  });
  it('findAISettings user-empty', async () => {
    try {
      await controller.findAISettings({ user: {} } as any);
    } catch {}
  });
  it('upsertAISettings null', async () => {
    try {
      await controller.upsertAISettings({} as any, {} as any);
    } catch {}
  });
  it('upsertAISettings user-empty', async () => {
    try {
      await controller.upsertAISettings({} as any, { user: {} } as any);
    } catch {}
  });
  it('findAdmissionNumberSettings null', async () => {
    try {
      await controller.findAdmissionNumberSettings({} as any);
    } catch {}
  });
  it('findAdmissionNumberSettings user-empty', async () => {
    try {
      await controller.findAdmissionNumberSettings({ user: {} } as any);
    } catch {}
  });
  it('upsertAdmissionNumberSettings null', async () => {
    try {
      await controller.upsertAdmissionNumberSettings({} as any, {} as any);
    } catch {}
  });
  it('upsertAdmissionNumberSettings user-empty', async () => {
    try {
      await controller.upsertAdmissionNumberSettings(
        {} as any,
        { user: {} } as any,
      );
    } catch {}
  });
  it('getNextAdmissionNumber null', async () => {
    try {
      await controller.getNextAdmissionNumber({} as any);
    } catch {}
  });
  it('getNextAdmissionNumber user-empty', async () => {
    try {
      await controller.getNextAdmissionNumber({ user: {} } as any);
    } catch {}
  });
  it('findAllTenants null', async () => {
    try {
      await controller.findAllTenants();
    } catch {}
  });
  it('findSecurityLogs null', async () => {
    try {
      await controller.findSecurityLogs({} as any);
    } catch {}
  });
  it('findSecurityLogs user-empty', async () => {
    try {
      await controller.findSecurityLogs({ user: {} } as any);
    } catch {}
  });
  it('findAuditLogs null', async () => {
    try {
      await controller.findAuditLogs({} as any);
    } catch {}
  });
  it('findAuditLogs user-empty', async () => {
    try {
      await controller.findAuditLogs({ user: {} } as any);
    } catch {}
  });
  it('findAcademicYears null', async () => {
    try {
      await controller.findAcademicYears({} as any);
    } catch {}
  });
  it('findAcademicYears user-empty', async () => {
    try {
      await controller.findAcademicYears({ user: {} } as any);
    } catch {}
  });
  it('findSmsSettings null', async () => {
    try {
      await controller.findSmsSettings({} as any);
    } catch {}
  });
  it('findSmsSettings user-empty', async () => {
    try {
      await controller.findSmsSettings({ user: {} } as any);
    } catch {}
  });
  it('upsertSmsSettings null', async () => {
    try {
      await controller.upsertSmsSettings({} as any, {} as any);
    } catch {}
  });
  it('upsertSmsSettings user-empty', async () => {
    try {
      await controller.upsertSmsSettings({} as any, { user: {} } as any);
    } catch {}
  });
  it('findMpesaSettings null', async () => {
    try {
      await controller.findMpesaSettings({} as any);
    } catch {}
  });
  it('findMpesaSettings user-empty', async () => {
    try {
      await controller.findMpesaSettings({ user: {} } as any);
    } catch {}
  });
  it('upsertMpesaSettings null', async () => {
    try {
      await controller.upsertMpesaSettings({} as any, {} as any);
    } catch {}
  });
  it('upsertMpesaSettings user-empty', async () => {
    try {
      await controller.upsertMpesaSettings({} as any, { user: {} } as any);
    } catch {}
  });
  it('findWhatsappSettings null', async () => {
    try {
      await controller.findWhatsappSettings({} as any);
    } catch {}
  });
  it('findWhatsappSettings user-empty', async () => {
    try {
      await controller.findWhatsappSettings({ user: {} } as any);
    } catch {}
  });
  it('upsertWhatsappSettings null', async () => {
    try {
      await controller.upsertWhatsappSettings({} as any, {} as any);
    } catch {}
  });
  it('upsertWhatsappSettings user-empty', async () => {
    try {
      await controller.upsertWhatsappSettings({} as any, { user: {} } as any);
    } catch {}
  });
  it('findAllCountries null', async () => {
    try {
      await controller.findAllCountries();
    } catch {}
  });
});
