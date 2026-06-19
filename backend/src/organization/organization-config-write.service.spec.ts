import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationConfigWriteService } from './organization-config-write.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OrganizationConfigWriteService', () => {
  let service: OrganizationConfigWriteService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    tenants: { findUnique: jest.Mock; update: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      tenants: { findUnique: jest.fn(), update: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationConfigWriteService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(OrganizationConfigWriteService);
  });

  describe('saveTenantConfig', () => {
    it('writes config under tenants.settings.config for the caller tenant', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ settings: { x: 1 } });
      prisma.tenants.update.mockResolvedValue({});

      const res = await service.saveTenantConfig(
        'user-1',
        'tenant-1',
        { privacy: true },
        'tenant-1',
      );

      const updateArg = prisma.tenants.update.mock.calls[0][0];
      expect(updateArg.where).toEqual({ id: 'tenant-1' });
      expect(updateArg.data.settings).toEqual({
        x: 1,
        config: { privacy: true },
      });
      expect(res).toEqual({ config: { privacy: true } });
    });

    it('returns null and does not write when the tenantId is not the caller tenant', async () => {
      const res = await service.saveTenantConfig(
        'user-1',
        'other-tenant',
        { privacy: true },
        'tenant-1',
      );
      expect(res).toBeNull();
      expect(prisma.tenants.update).not.toHaveBeenCalled();
    });

    it('resolves tenant from profiles when JWT tenant is absent', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-9' });
      prisma.tenants.findUnique.mockResolvedValue({ settings: null });
      prisma.tenants.update.mockResolvedValue({});

      const res = await service.saveTenantConfig(
        'user-1',
        'tenant-9',
        { a: 1 },
        undefined,
      );
      expect(prisma.profiles.findUnique).toHaveBeenCalled();
      expect(res).toEqual({ config: { a: 1 } });
    });
  });

  describe('getTierDetails', () => {
    it('derives tier + limits from the tenants row', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        subscription_tier: 'premium',
        max_schools: 5,
        max_students: 1000,
        max_staff: 200,
        features: { sms: true },
      });

      const res = await service.getTierDetails('user-1', 'tenant-1');

      expect(res).toEqual({
        tier: 'premium',
        limits: { max_schools: 5, max_students: 1000, max_staff: 200 },
        features: { sms: true },
      });
    });

    it('returns a free default envelope when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      const res = await service.getTierDetails('user-1', undefined);
      expect(res.tier).toBe('free');
      expect(res.limits).toEqual({
        max_schools: 0,
        max_students: 0,
        max_staff: 0,
      });
    });
  });
});
