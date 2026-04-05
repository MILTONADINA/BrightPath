import { Test, TestingModule } from '@nestjs/testing';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SettingsController', () => {
  let controller: SettingsController;

  const mockSettingsService = {
    findAISettings: jest.fn(),
    upsertAISettings: jest.fn(),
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
      controllers: [SettingsController],
      providers: [
        { provide: SettingsService, useValue: mockSettingsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SettingsController>(SettingsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAISettings', () => {
    it('should call settingsService.findAISettings with tenant_id and feature', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findAISettings.mockResolvedValue([]);
      controller.findAISettings(mockReq, 'chat');
      expect(mockSettingsService.findAISettings).toHaveBeenCalledWith('tenant-1', 'chat');
    });

    it('should default to empty string when tenant_id is missing', () => {
      const mockReq = { user: {} } as any;
      mockSettingsService.findAISettings.mockResolvedValue([]);
      controller.findAISettings(mockReq);
      expect(mockSettingsService.findAISettings).toHaveBeenCalledWith('', undefined);
    });
  });

  describe('upsertAISettings', () => {
    it('should call settingsService.upsertAISettings with correct params', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      const dto = { feature_key: 'chat', is_enabled: true, provider: 'openai', model: 'gpt-4', settings: {}, usage_limits: {} } as any;
      mockSettingsService.upsertAISettings.mockResolvedValue({});
      controller.upsertAISettings(dto, mockReq);
      expect(mockSettingsService.upsertAISettings).toHaveBeenCalledWith('tenant-1', 'chat', expect.objectContaining({ is_enabled: true }));
    });
  });

  describe('findAdmissionNumberSettings', () => {
    it('should call settingsService.findAdmissionNumberSettings', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findAdmissionNumberSettings.mockResolvedValue({});
      controller.findAdmissionNumberSettings(mockReq);
      expect(mockSettingsService.findAdmissionNumberSettings).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('upsertAdmissionNumberSettings', () => {
    it('should call settingsService.upsertAdmissionNumberSettings', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      const dto = { prefix: 'ADM', padding: 4 } as any;
      mockSettingsService.upsertAdmissionNumberSettings.mockResolvedValue({});
      controller.upsertAdmissionNumberSettings(dto, mockReq);
      expect(mockSettingsService.upsertAdmissionNumberSettings).toHaveBeenCalledWith('tenant-1', dto);
    });
  });

  describe('getNextAdmissionNumber', () => {
    it('should call settingsService.getNextAdmissionNumber', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.getNextAdmissionNumber.mockResolvedValue('ADM-0001');
      controller.getNextAdmissionNumber(mockReq);
      expect(mockSettingsService.getNextAdmissionNumber).toHaveBeenCalledWith('tenant-1');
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
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith('tenant-1', 50);
    });

    it('should default limit to 100 when not provided', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findSecurityAuditLogs.mockResolvedValue([]);
      controller.findSecurityLogs(mockReq);
      expect(mockSettingsService.findSecurityAuditLogs).toHaveBeenCalledWith('tenant-1', 100);
    });
  });

  describe('findAuditLogs', () => {
    it('should pass parsed limit to service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findAuditLogs.mockResolvedValue([]);
      controller.findAuditLogs(mockReq, '25');
      expect(mockSettingsService.findAuditLogs).toHaveBeenCalledWith('tenant-1', 25);
    });
  });

  describe('findAcademicYears', () => {
    it('should call settingsService.findAcademicYears', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findAcademicYears.mockResolvedValue([]);
      controller.findAcademicYears(mockReq);
      expect(mockSettingsService.findAcademicYears).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('SMS settings', () => {
    it('findSmsSettings should call service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findSmsSettings.mockResolvedValue({});
      controller.findSmsSettings(mockReq);
      expect(mockSettingsService.findSmsSettings).toHaveBeenCalledWith('tenant-1');
    });

    it('upsertSmsSettings should call service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.upsertSmsSettings.mockResolvedValue({});
      controller.upsertSmsSettings({ provider: 'africastalking' } as any, mockReq);
      expect(mockSettingsService.upsertSmsSettings).toHaveBeenCalledWith('tenant-1', expect.any(Object));
    });
  });

  describe('M-Pesa settings', () => {
    it('findMpesaSettings should call service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findMpesaSettings.mockResolvedValue({});
      controller.findMpesaSettings(mockReq);
      expect(mockSettingsService.findMpesaSettings).toHaveBeenCalledWith('tenant-1');
    });

    it('upsertMpesaSettings should call service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.upsertMpesaSettings.mockResolvedValue({});
      controller.upsertMpesaSettings({ shortcode: '174379' } as any, mockReq);
      expect(mockSettingsService.upsertMpesaSettings).toHaveBeenCalledWith('tenant-1', expect.any(Object));
    });
  });

  describe('WhatsApp settings', () => {
    it('findWhatsappSettings should call service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.findWhatsappSettings.mockResolvedValue({});
      controller.findWhatsappSettings(mockReq);
      expect(mockSettingsService.findWhatsappSettings).toHaveBeenCalledWith('tenant-1');
    });

    it('upsertWhatsappSettings should call service', () => {
      const mockReq = { user: { tenant_id: 'tenant-1' } } as any;
      mockSettingsService.upsertWhatsappSettings.mockResolvedValue({});
      controller.upsertWhatsappSettings({ phone_number_id: '123' } as any, mockReq);
      expect(mockSettingsService.upsertWhatsappSettings).toHaveBeenCalledWith('tenant-1', expect.any(Object));
    });
  });

  describe('findAllCountries', () => {
    it('should call settingsService.findAllCountries (public endpoint)', () => {
      mockSettingsService.findAllCountries.mockResolvedValue([]);
      controller.findAllCountries();
      expect(mockSettingsService.findAllCountries).toHaveBeenCalled();
    });
  });
});
