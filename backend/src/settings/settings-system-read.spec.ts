import { SettingsSystemService } from './settings-system.service';

describe('SettingsSystemService.getSystemSetting', () => {
  const setup = (row: unknown) => {
    const prisma = {
      system_settings: { findUnique: jest.fn().mockResolvedValue(row) },
    };
    return { prisma, svc: new SettingsSystemService(prisma as never) };
  };

  it('returns null without a query when there is no tenant (never reads another tenant row)', async () => {
    const { prisma, svc } = setup({ value: { x: 1 } });
    await expect(
      svc.getSystemSetting('', 'backup_frequency'),
    ).resolves.toBeNull();
    expect(prisma.system_settings.findUnique).not.toHaveBeenCalled();
  });

  it('reads by the composite tenant+category+key and wraps the stored value', async () => {
    const { prisma, svc } = setup({ value: { frequency: 'daily' } });
    await expect(
      svc.getSystemSetting('t1', 'backup', 'backup_cat'),
    ).resolves.toEqual({ value: { frequency: 'daily' } });
    expect(prisma.system_settings.findUnique).toHaveBeenCalledWith({
      where: {
        tenant_id_category_key: {
          tenant_id: 't1',
          category: 'backup_cat',
          key: 'backup',
        },
      },
      select: { value: true },
    });
  });

  it('defaults the category to general and returns null for an unsaved key', async () => {
    const { prisma, svc } = setup(null);
    await expect(svc.getSystemSetting('t1', 'k')).resolves.toBeNull();
    expect(
      prisma.system_settings.findUnique.mock.calls[0][0].where
        .tenant_id_category_key.category,
    ).toBe('general');
  });
});
