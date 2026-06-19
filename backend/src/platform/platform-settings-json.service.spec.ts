import { Test, TestingModule } from '@nestjs/testing';
import { PlatformSettingsJsonService } from './platform-settings-json.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformSettingsJsonService', () => {
  let service: PlatformSettingsJsonService;
  const prisma = {
    tenant_admin_settings: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformSettingsJsonService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(PlatformSettingsJsonService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getValue', () => {
    it('returns the stored value scoped to the tenant_id+key composite', async () => {
      prisma.tenant_admin_settings.findUnique.mockResolvedValue({
        value: { history: [1, 2, 3] },
      });
      const result = await service.getValue<{ history: number[] }>(
        'tenant-1',
        'backup_history',
      );
      expect(result).toEqual({ history: [1, 2, 3] });
      expect(prisma.tenant_admin_settings.findUnique).toHaveBeenCalledWith({
        where: {
          tenant_id_key: { tenant_id: 'tenant-1', key: 'backup_history' },
        },
        select: { value: true },
      });
    });

    it('returns null when the key is absent (honest empty state)', async () => {
      prisma.tenant_admin_settings.findUnique.mockResolvedValue(null);
      const result = await service.getValue('tenant-1', 'missing_key');
      expect(result).toBeNull();
    });

    it('returns null when the row exists but stores a null value', async () => {
      prisma.tenant_admin_settings.findUnique.mockResolvedValue({
        value: null,
      });
      const result = await service.getValue('tenant-1', 'cleared_key');
      expect(result).toBeNull();
    });
  });

  describe('setValue', () => {
    it('upserts the JSON value and returns success', async () => {
      prisma.tenant_admin_settings.upsert.mockResolvedValue({});
      const result = await service.setValue('tenant-1', 'integration_status', {
        resend: 'operational',
      });
      expect(result).toEqual({ success: true });
      const call = prisma.tenant_admin_settings.upsert.mock.calls[0][0];
      expect(call.where).toEqual({
        tenant_id_key: { tenant_id: 'tenant-1', key: 'integration_status' },
      });
      expect(call.create).toMatchObject({
        tenant_id: 'tenant-1',
        key: 'integration_status',
        value: { resend: 'operational' },
      });
      expect(call.update).toMatchObject({
        value: { resend: 'operational' },
      });
      expect(call.update.updated_at).toBeInstanceOf(Date);
    });

    it('coerces an undefined value to null before persisting', async () => {
      prisma.tenant_admin_settings.upsert.mockResolvedValue({});
      const result = await service.setValue('tenant-1', 'cleared', undefined);
      expect(result).toEqual({ success: true });
      const call = prisma.tenant_admin_settings.upsert.mock.calls[0][0];
      expect(call.create.value).toBeNull();
      expect(call.update.value).toBeNull();
    });
  });
});
