import {
  appendTenantSettingsArrayItem,
  patchTenantSettingsArrayItem,
} from './tenant-settings-merge.helper';
import { PrismaService } from '../prisma/prisma.service';

describe('tenant-settings-merge array helpers', () => {
  const prisma = {
    $executeRaw: jest.fn().mockResolvedValue(1),
  } as unknown as PrismaService & { $executeRaw: jest.Mock };

  afterEach(() => jest.clearAllMocks());

  const text = (): string =>
    (
      (prisma.$executeRaw as jest.Mock).mock.calls[0][0] as {
        strings: string[];
      }
    ).strings.join(' ');
  const values = (): unknown[] =>
    (
      (prisma.$executeRaw as jest.Mock).mock.calls[0][0] as {
        values: unknown[];
      }
    ).values;

  describe('appendTenantSettingsArrayItem', () => {
    it('emits an atomic DB-side concat (||) binding only the new element', async () => {
      const rows = await appendTenantSettingsArrayItem(
        prisma,
        'tenant-1',
        'translations',
        { id: 'x', value: 'v' },
      );
      expect(rows).toBe(1);
      expect(text()).toContain('||');
      expect(values()).toContain('{translations}');
      expect(values()).toContain('{"id":"x","value":"v"}');
    });

    it('rejects a non-whitelisted key', async () => {
      await expect(
        appendTenantSettingsArrayItem(prisma, 'tenant-1', 'evil' as never, {}),
      ).rejects.toThrow(/Illegal tenant settings key/);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });
  });

  describe('patchTenantSettingsArrayItem', () => {
    it('emits a jsonb_agg element-scoped merge preserving siblings', async () => {
      const rows = await patchTenantSettingsArrayItem(
        prisma,
        'tenant-1',
        'translations',
        'x',
        { value: 'B' },
      );
      expect(rows).toBe(1);
      expect(text()).toContain('jsonb_agg');
      expect(values()).toContain('x');
      expect(values()).toContain('{"value":"B"}');
    });

    it('rejects a non-whitelisted key', async () => {
      await expect(
        patchTenantSettingsArrayItem(
          prisma,
          'tenant-1',
          'evil' as never,
          'x',
          {},
        ),
      ).rejects.toThrow(/Illegal tenant settings key/);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });
  });
});
