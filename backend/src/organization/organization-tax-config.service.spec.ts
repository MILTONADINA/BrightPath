import { Test, TestingModule } from '@nestjs/testing';
import {
  OrganizationTaxConfigService,
  TaxConfig,
} from './organization-tax-config.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OrganizationTaxConfigService', () => {
  let service: OrganizationTaxConfigService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    tenants: { findUnique: jest.fn(), update: jest.fn() },
    // Atomic jsonb_set merge (1 row affected = tenant exists).
    $executeRaw: jest.fn().mockResolvedValue(1),
  };

  const sample: TaxConfig = {
    enabled: true,
    type: 'gst',
    rate: 7.5,
    includedInPrice: true,
    taxNumber: 'KRA123',
    displayOnInvoice: false,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.$executeRaw.mockResolvedValue(1);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationTaxConfigService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(OrganizationTaxConfigService);
  });

  describe('getTaxConfig', () => {
    it('returns defaults when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      const cfg = await service.getTaxConfig('u1');
      expect(cfg.type).toBe('vat');
      expect(cfg).toMatchObject({ enabled: false, rate: 0 });
      expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
    });

    it('returns defaults when tenant has no stored taxConfig', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ settings: {} });
      const cfg = await service.getTaxConfig('u1', 't1');
      // INV-MONEY-005: no stored payer choice means no tax, not Kenyan VAT.
      expect(cfg).toMatchObject({ enabled: false, rate: 0 });
      expect(cfg.taxNumber).toBe('');
    });

    it('returns the stored config normalized', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        settings: { taxConfig: sample },
      });
      const cfg = await service.getTaxConfig('u1', 't1');
      expect(cfg).toEqual(sample);
    });

    it('coerces bad stored types back to defaults', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        settings: { taxConfig: { type: 'bogus', rate: 'NaN' } },
      });
      const cfg = await service.getTaxConfig('u1', 't1');
      expect(cfg.type).toBe('vat');
      expect(cfg).toMatchObject({ enabled: false, rate: 0 });
    });

    it.each([-1, 101, Number.POSITIVE_INFINITY])(
      'coerces out-of-range stored rate %s back to the default',
      async (rate) => {
        prisma.tenants.findUnique.mockResolvedValue({
          settings: { taxConfig: { rate } },
        });
        await expect(service.getTaxConfig('u1', 't1')).resolves.toMatchObject({
          rate: 0,
        });
      },
    );

    it('resolves tenant from profile when JWT tenant absent', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tp' });
      prisma.tenants.findUnique.mockResolvedValue({
        settings: { taxConfig: sample },
      });
      const cfg = await service.getTaxConfig('u1');
      expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
        where: { id: 'tp' },
        select: { settings: true },
      });
      expect(cfg).toEqual(sample);
    });
  });

  describe('saveTaxConfig', () => {
    it('returns null when no tenant resolves (never writes)', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      const res = await service.saveTaxConfig('u1', sample);
      expect(res).toBeNull();
      expect(prisma.tenants.update).not.toHaveBeenCalled();
    });

    it('atomically merges ONLY settings.taxConfig (jsonb_set), not the whole blob', async () => {
      const res = await service.saveTaxConfig('u1', sample, 't1');
      expect(res).toEqual(sample);
      // One atomic statement — no whole-column read-modify-write (which could
      // clobber a concurrent calendar/config/translations save).
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(prisma.tenants.update).not.toHaveBeenCalled();
      const sql = prisma.$executeRaw.mock.calls[0][0] as { values: unknown[] };
      expect(sql.values).toContain('{taxConfig}');
      expect(sql.values).toContain(JSON.stringify(sample));
      expect(sql.values).toContain('t1');
    });

    it('normalizes the incoming config before persisting', async () => {
      const res = await service.saveTaxConfig(
        'u1',
        { ...sample, type: 'invalid' as TaxConfig['type'] },
        't1',
      );
      expect(res?.type).toBe('vat');
      // The normalized (not raw) config is what gets persisted.
      const sql = prisma.$executeRaw.mock.calls[0][0] as { values: unknown[] };
      expect(sql.values).toContain(JSON.stringify({ ...sample, type: 'vat' }));
    });
  });
});
