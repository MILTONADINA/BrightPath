import { Test, TestingModule } from '@nestjs/testing';
import { SettingsSystemService } from './settings-system.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SettingsSystemService', () => {
  let service: SettingsSystemService;

  const mockPrisma = {
    system_settings: { upsert: jest.fn() },
    tenants: { findUnique: jest.fn(), update: jest.fn() },
    // Atomic jsonb top-level merge (mergeTenantSettings); the settings blob is
    // no longer read-modify-written through tenants.update.
    $executeRaw: jest.fn().mockResolvedValue(1),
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

    it('merges settings ATOMICALLY (jsonb ||) and updates timezone/currency scalars', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({ id: 't-1' });
      mockPrisma.tenants.update.mockResolvedValue({ id: 't-1' });

      await service.updateLocalization('t-1', {
        timezone: 'Africa/Lagos',
        currency: 'NGN',
        settings: { date_format: 'DD/MM/YYYY' },
      });

      // The settings patch is merged via an atomic jsonb concat (no whole-column
      // read-modify-write that could clobber a concurrent sub-key save).
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1);
      const sql = mockPrisma.$executeRaw.mock.calls[0][0] as {
        values: unknown[];
      };
      expect(sql.values).toContain(
        JSON.stringify({ date_format: 'DD/MM/YYYY' }),
      );
      // tenants.update carries ONLY the scalar columns, never settings.
      const data = mockPrisma.tenants.update.mock.calls[0][0].data;
      expect(data.timezone).toBe('Africa/Lagos');
      expect(data.currency).toBe('NGN');
      expect(data).not.toHaveProperty('settings');
    });

    it('merges the settings patch atomically without a prior settings read', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({ id: 't-1' });
      mockPrisma.tenants.update.mockResolvedValue({ id: 't-1' });
      await service.updateLocalization('t-1', {
        settings: { theme: 'dark' },
      });
      const sql = mockPrisma.$executeRaw.mock.calls[0][0] as {
        values: unknown[];
      };
      expect(sql.values).toContain(JSON.stringify({ theme: 'dark' }));
      const data = mockPrisma.tenants.update.mock.calls[0][0].data;
      expect(data).not.toHaveProperty('settings');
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
