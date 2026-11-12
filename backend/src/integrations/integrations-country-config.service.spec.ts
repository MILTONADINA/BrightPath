import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationsCountryConfigService } from './integrations-country-config.service';
import { PrismaService } from '../prisma/prisma.service';

describe('IntegrationsCountryConfigService', () => {
  let service: IntegrationsCountryConfigService;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IntegrationsCountryConfigService,
        {
          provide: PrismaService,
          useValue: {
            profiles: { findUnique: jest.fn() },
            tenants: { findUnique: jest.fn() },
            country_presets: { findUnique: jest.fn() },
            payment_gateways: { findMany: jest.fn() },
          },
        },
      ],
    }).compile();

    service = module.get(IntegrationsCountryConfigService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns null when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    const result = await service.countryConfig('u1');
    expect(result).toBeNull();
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
  });

  it('returns null when profile row has null tenant_id', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    const result = await service.countryConfig('u1');
    expect(result).toBeNull();
  });

  it('returns null when the tenant row is missing', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.tenants.findUnique.mockResolvedValue(null);
    const result = await service.countryConfig('u1');
    expect(result).toBeNull();
    expect(prisma.payment_gateways.findMany).not.toHaveBeenCalled();
  });

  it('maps country + gateways scoped to the tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.tenants.findUnique.mockResolvedValue({ country_code: 'KE' });
    prisma.country_presets.findUnique.mockResolvedValue({ name: 'Kenya' });
    prisma.payment_gateways.findMany.mockResolvedValue([
      { provider: 'mpesa', name: 'M-Pesa', is_active: true },
      { provider: 'stripe', name: 'Stripe', is_active: null },
    ]);

    const result = await service.countryConfig('u1');

    expect(prisma.payment_gateways.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 't1' } }),
    );
    expect(prisma.country_presets.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'KE' } }),
    );
    expect(result).toEqual({
      id: 'KE',
      name: 'Kenya',
      // FR-019 / SC-006: a configured, active gateway with no current
      // provider decision stays a candidate and advertises nothing.
      payment_gateways: [
        {
          provider: 'mpesa',
          name: 'M-Pesa',
          is_active: false,
          advertised_operations: [],
        },
        {
          provider: 'stripe',
          name: 'Stripe',
          is_active: false,
          advertised_operations: [],
        },
      ],
    });
  });

  it('falls back to the country code when no preset name exists', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.tenants.findUnique.mockResolvedValue({ country_code: 'ZZ' });
    prisma.country_presets.findUnique.mockResolvedValue(null);
    prisma.payment_gateways.findMany.mockResolvedValue([]);

    const result = await service.countryConfig('u1');

    expect(result).toEqual({ id: 'ZZ', name: 'ZZ', payment_gateways: [] });
  });
});
