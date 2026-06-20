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
      expect(cfg.rate).toBe(16);
      expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
    });

    it('returns defaults when tenant has no stored taxConfig', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ settings: {} });
      const cfg = await service.getTaxConfig('u1', 't1');
      expect(cfg.enabled).toBe(true);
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
      expect(cfg.rate).toBe(16);
    });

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

    it('persists under settings.taxConfig and preserves other settings', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        settings: { config: { keep: 1 } },
      });
      prisma.tenants.update.mockResolvedValue({});
      const res = await service.saveTaxConfig('u1', sample, 't1');
      expect(res).toEqual(sample);
      const arg = prisma.tenants.update.mock.calls[0][0];
      expect(arg.where).toEqual({ id: 't1' });
      expect(arg.data.settings).toMatchObject({
        config: { keep: 1 },
        taxConfig: sample,
      });
      expect(arg.data.updated_at).toBeInstanceOf(Date);
    });

    it('normalizes the incoming config before persisting', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ settings: null });
      prisma.tenants.update.mockResolvedValue({});
      const res = await service.saveTaxConfig(
        'u1',
        { ...sample, type: 'invalid' as TaxConfig['type'] },
        't1',
      );
      expect(res?.type).toBe('vat');
    });
  });
});
