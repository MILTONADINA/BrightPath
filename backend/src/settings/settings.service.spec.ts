import { Test, TestingModule } from '@nestjs/testing';
import { SettingsService } from './settings.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SettingsService', () => {
  let service: SettingsService;

  const mockPrismaService = {
    ai_settings: {
      findMany: jest.fn(),
      upsert: jest.fn(),
    },
    admission_number_settings: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn(),
    },
    tenants: {
      findMany: jest.fn(),
    },
    security_audit_log: {
      findMany: jest.fn(),
    },
    audit_logs: {
      findMany: jest.fn(),
    },
    academic_years: {
      findMany: jest.fn(),
    },
    sms_settings: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    mpesa_settings: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    whatsapp_settings: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    country_presets: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<SettingsService>(SettingsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAISettings', () => {
    it('should return AI settings for a tenant', async () => {
      const mockSettings = [{ id: 'ai-1', tenant_id: 'tenant-1', feature_key: 'grade_suggestions' }];
      mockPrismaService.ai_settings.findMany.mockResolvedValue(mockSettings);

      const result = await service.findAISettings('tenant-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.ai_settings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
      );
    });

    it('should filter by feature key when provided', async () => {
      mockPrismaService.ai_settings.findMany.mockResolvedValue([]);

      await service.findAISettings('tenant-1', 'grade_suggestions');

      expect(mockPrismaService.ai_settings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', feature_key: 'grade_suggestions' },
        }),
      );
    });
  });

  describe('upsertAISettings', () => {
    it('should upsert AI settings with defaults for missing fields', async () => {
      const mockResult = {
        tenant_id: 'tenant-1',
        feature_key: 'grade_suggestions',
        is_enabled: false,
        settings: {},
      };
      mockPrismaService.ai_settings.upsert.mockResolvedValue(mockResult);

      const result = await service.upsertAISettings('tenant-1', 'grade_suggestions', {
        is_enabled: false,
      });

      expect(result).toEqual(mockResult);
      expect(mockPrismaService.ai_settings.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id_feature_key: { tenant_id: 'tenant-1', feature_key: 'grade_suggestions' } },
        }),
      );
    });
  });

  describe('getNextAdmissionNumber', () => {
    it('should return default number when no settings found', async () => {
      mockPrismaService.admission_number_settings.findUnique.mockResolvedValue(null);

      const result = await service.getNextAdmissionNumber('tenant-1');

      expect(result).toBe('0001');
    });

    it('should format admission number with prefix, padding and suffix', async () => {
      mockPrismaService.admission_number_settings.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
        prefix: 'STD',
        suffix: '/25',
        current_number: 42,
        padding: 4,
      });
      mockPrismaService.admission_number_settings.update.mockResolvedValue({});

      const result = await service.getNextAdmissionNumber('tenant-1');

      expect(result).toBe('STD0042/25');
    });

    it('should increment the current number after retrieval', async () => {
      mockPrismaService.admission_number_settings.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
        prefix: '',
        suffix: '',
        current_number: 10,
        padding: 4,
      });
      mockPrismaService.admission_number_settings.update.mockResolvedValue({});

      await service.getNextAdmissionNumber('tenant-1');

      expect(mockPrismaService.admission_number_settings.update).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        data: { current_number: 11 },
      });
    });
  });

  describe('findSmsSettings', () => {
    it('should return SMS settings for a tenant', async () => {
      const mockSettings = { id: 'sms-1', tenant_id: 'tenant-1', provider: 'africastalking' };
      mockPrismaService.sms_settings.findFirst.mockResolvedValue(mockSettings);

      const result = await service.findSmsSettings('tenant-1');

      expect(result).toEqual(mockSettings);
    });

    it('should return null when no SMS settings configured', async () => {
      mockPrismaService.sms_settings.findFirst.mockResolvedValue(null);

      const result = await service.findSmsSettings('tenant-1');

      expect(result).toBeNull();
    });
  });

  describe('upsertSmsSettings', () => {
    it('should create SMS settings when none exist', async () => {
      mockPrismaService.sms_settings.findFirst.mockResolvedValue(null);
      mockPrismaService.sms_settings.create.mockResolvedValue({
        id: 'sms-new',
        tenant_id: 'tenant-1',
        provider: 'africastalking',
        is_active: false,
      });

      const result = await service.upsertSmsSettings('tenant-1', {
        provider: 'africastalking',
        api_key: 'secret-key',
      });

      expect(result.id).toBe('sms-new');
      expect(mockPrismaService.sms_settings.create).toHaveBeenCalled();
    });

    it('should update existing SMS settings', async () => {
      mockPrismaService.sms_settings.findFirst.mockResolvedValue({
        id: 'sms-1',
        tenant_id: 'tenant-1',
        provider: 'twilio',
      });
      mockPrismaService.sms_settings.update.mockResolvedValue({
        id: 'sms-1',
        provider: 'africastalking',
        is_active: true,
      });

      const result = await service.upsertSmsSettings('tenant-1', {
        provider: 'africastalking',
        is_active: true,
      });

      expect(mockPrismaService.sms_settings.update).toHaveBeenCalled();
      expect(result.is_active).toBe(true);
    });
  });

  describe('findAllTenants', () => {
    it('should return all tenants ordered by name', async () => {
      const mockTenants = [
        { id: 'tenant-1', name: 'Alpha School', slug: 'alpha', type: 'school', status: 'active' },
        { id: 'tenant-2', name: 'Beta School', slug: 'beta', type: 'school', status: 'active' },
      ];
      mockPrismaService.tenants.findMany.mockResolvedValue(mockTenants);

      const result = await service.findAllTenants();

      expect(result).toHaveLength(2);
      expect(mockPrismaService.tenants.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { name: 'asc' } }),
      );
    });
  });

  describe('findAllCountries', () => {
    it('should return all country presets ordered by name', async () => {
      const mockCountries = [
        { id: 'KE', name: 'Kenya' },
        { id: 'NG', name: 'Nigeria' },
        { id: 'ZA', name: 'South Africa' },
      ];
      mockPrismaService.country_presets.findMany.mockResolvedValue(mockCountries);

      const result = await service.findAllCountries();

      expect(result).toHaveLength(3);
      expect(mockPrismaService.country_presets.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { name: 'asc' } }),
      );
    });
  });
});
