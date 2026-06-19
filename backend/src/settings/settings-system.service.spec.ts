import { Test, TestingModule } from '@nestjs/testing';
import { SettingsSystemService } from './settings-system.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SettingsSystemService', () => {
  let service: SettingsSystemService;

  const mockPrisma = {
    system_settings: { upsert: jest.fn() },
    tenants: { findUnique: jest.fn(), update: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingsSystemService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<SettingsSystemService>(SettingsSystemService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('upsertSystemSetting', () => {
    it('upserts on the (tenant, category, key) composite key', async () => {
      mockPrisma.system_settings.upsert.mockResolvedValue({ id: 's1' });
      await service.upsertSystemSetting('t-1', 'theme', { dark: true });

      expect(mockPrisma.system_settings.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id_category_key: {
              tenant_id: 't-1',
              category: 'general',
              key: 'theme',
            },
          },
          create: expect.objectContaining({
            tenant_id: 't-1',
            category: 'general',
            key: 'theme',
          }),
        }),
      );
    });

    it('honours an explicit category and updatedBy', async () => {
      mockPrisma.system_settings.upsert.mockResolvedValue({ id: 's2' });
      await service.upsertSystemSetting(
        't-1',
        'limit',
        { max: 5 },
        'billing',
        'admin-1',
      );
      const arg = mockPrisma.system_settings.upsert.mock.calls[0][0];
      expect(arg.where.tenant_id_category_key.category).toBe('billing');
      expect(arg.create.updated_by).toBe('admin-1');
      expect(arg.update.updated_by).toBe('admin-1');
    });
  });

  describe('updateLocalization', () => {
    it('throws NotFound when the tenant is missing', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue(null);
      await expect(
        service.updateLocalization('t-x', { currency: 'NGN' }),
      ).rejects.toThrow('Tenant not found');
    });

    it('merges settings JSON and updates timezone/currency', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        settings: { language: 'en' },
      });
      mockPrisma.tenants.update.mockResolvedValue({ id: 't-1' });

      await service.updateLocalization('t-1', {
        timezone: 'Africa/Lagos',
        currency: 'NGN',
        settings: { date_format: 'DD/MM/YYYY' },
      });

      expect(mockPrisma.tenants.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 't-1' },
          data: expect.objectContaining({
            timezone: 'Africa/Lagos',
            currency: 'NGN',
            settings: { language: 'en', date_format: 'DD/MM/YYYY' },
          }),
        }),
      );
    });

    it('starts from an empty object when existing settings are not an object', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({ settings: null });
      mockPrisma.tenants.update.mockResolvedValue({ id: 't-1' });
      await service.updateLocalization('t-1', {
        settings: { theme: 'dark' },
      });
      const data = mockPrisma.tenants.update.mock.calls[0][0].data;
      expect(data.settings).toEqual({ theme: 'dark' });
      expect(data).not.toHaveProperty('timezone');
      expect(data).not.toHaveProperty('currency');
    });

    it('only stamps updated_at when no fields are supplied', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        settings: { language: 'en' },
      });
      mockPrisma.tenants.update.mockResolvedValue({ id: 't-1' });
      await service.updateLocalization('t-1', {});
      const data = mockPrisma.tenants.update.mock.calls[0][0].data;
      expect(data).not.toHaveProperty('settings');
      expect(data.updated_at).toBeInstanceOf(Date);
    });
  });
});
