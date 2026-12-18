import { Test, TestingModule } from '@nestjs/testing';
import { PlatformSettingsJsonService } from './platform-settings-json.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformSettingsJsonService', () => {
  let service: PlatformSettingsJsonService;
  const executeRaw = jest.fn();
  const transactionFindUnique = jest.fn();
  const transactionUpsert = jest.fn();
  const transactionSystemFindFirst = jest.fn();
  const transactionSystemUpdate = jest.fn();
  const transactionSystemCreate = jest.fn();
  const transaction = jest.fn((callback: (tx: unknown) => unknown) =>
    callback({
      $executeRaw: executeRaw,
      tenant_admin_settings: {
        findUnique: transactionFindUnique,
        upsert: transactionUpsert,
      },
      system_settings: {
        findFirst: transactionSystemFindFirst,
        update: transactionSystemUpdate,
        create: transactionSystemCreate,
      },
    }),
  );
  const prisma = {
    $transaction: transaction,
    tenant_admin_settings: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
    system_settings: { findFirst: jest.fn() },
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
    executeRaw.mockResolvedValue(1);
    transactionUpsert.mockResolvedValue({});
    transactionSystemUpdate.mockResolvedValue({});
    transactionSystemCreate.mockResolvedValue({});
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

    it('reads a null-tenant platform administrator from the global namespace', async () => {
      prisma.system_settings.findFirst.mockResolvedValue({
        value: [{ id: 'global-backup' }],
      });

      await expect(service.getValue(null, 'backup_history')).resolves.toEqual([
        { id: 'global-backup' },
      ]);
      expect(prisma.system_settings.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: null,
          category: 'platform_json',
          key: 'backup_history',
        },
        select: { value: true },
      });
      expect(prisma.tenant_admin_settings.findUnique).not.toHaveBeenCalled();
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

    it('atomically creates a global setting when tenant context is null', async () => {
      transactionSystemFindFirst.mockResolvedValue(null);

      await expect(
        service.setValue(null, 'backup_history', [{ id: 'global-backup' }]),
      ).resolves.toEqual({ success: true });

      expect(transactionSystemCreate).toHaveBeenCalledWith({
        data: {
          tenant_id: null,
          category: 'platform_json',
          key: 'backup_history',
          value: [{ id: 'global-backup' }],
        },
      });
      expect(prisma.tenant_admin_settings.upsert).not.toHaveBeenCalled();
    });
  });

  describe('atomic array-item mutations', () => {
    it('locks, rereads, and preserves an unrelated item while upserting one id', async () => {
      transactionFindUnique.mockResolvedValue({
        value: [
          { id: 'existing-a', value: 1 },
          { id: 'existing-b', value: 2 },
        ],
      });

      await expect(
        service.upsertArrayItem('tenant-1', 'webhooks', 'existing-b', {
          value: 20,
        }),
      ).resolves.toEqual({ success: true });

      expect(transaction).toHaveBeenCalledTimes(1);
      expect(executeRaw).toHaveBeenCalledTimes(1);
      expect(executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        transactionFindUnique.mock.invocationCallOrder[0],
      );
      expect(transactionUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({
            value: [
              { id: 'existing-a', value: 1 },
              { id: 'existing-b', value: 20 },
            ],
          }),
        }),
      );
    });

    it('deletes only the addressed item from the locked current value', async () => {
      transactionFindUnique.mockResolvedValue({
        value: [
          { id: 'existing-a', value: 1 },
          { id: 'existing-b', value: 2 },
        ],
      });

      await service.deleteArrayItem('tenant-1', 'webhooks', 'existing-a');

      expect(transactionUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({
            value: [{ id: 'existing-b', value: 2 }],
          }),
        }),
      );
    });

    it('mutates an existing global array without using tenant UUID storage', async () => {
      transactionSystemFindFirst.mockResolvedValue({
        id: 'global-row',
        value: [{ id: 'existing-a', value: 1 }],
      });

      await service.upsertArrayItem(null, 'webhooks', 'existing-b', {
        value: 2,
      });

      expect(transactionSystemUpdate).toHaveBeenCalledWith({
        where: { id: 'global-row', tenant_id: null },
        data: expect.objectContaining({
          value: [
            { id: 'existing-a', value: 1 },
            { id: 'existing-b', value: 2 },
          ],
        }),
      });
      expect(transactionUpsert).not.toHaveBeenCalled();
    });
  });
});
