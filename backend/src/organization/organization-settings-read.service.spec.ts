import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationSettingsReadService } from './organization-settings-read.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OrganizationSettingsReadService', () => {
  let service: OrganizationSettingsReadService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    tenants: { findUnique: jest.Mock };
    schools: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      tenants: { findUnique: jest.fn() },
      schools: { findFirst: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationSettingsReadService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(OrganizationSettingsReadService);
  });

  afterEach(() => jest.clearAllMocks());

  // ── getConfig ───────────────────────────────────────────────────────
  describe('getConfig', () => {
    it('merges settings.config with tenant timezone/currency fallbacks', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        id: 'tenant-1',
        timezone: 'Africa/Nairobi',
        currency: 'KES',
        settings: { config: { language: 'sw', primary_color: '#fff' } },
      });
      const cfg = await service.getConfig('user-1', 'tenant-1');
      expect(cfg).toMatchObject({
        id: 'tenant-1',
        tenant_id: 'tenant-1',
        language: 'sw',
        primary_color: '#fff',
        timezone: 'Africa/Nairobi',
        currency: 'KES',
      });
    });

    it('prefers config timezone/currency over tenant columns', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        id: 'tenant-1',
        timezone: 'Africa/Nairobi',
        currency: 'KES',
        settings: { config: { timezone: 'UTC', currency: 'USD' } },
      });
      const cfg = await service.getConfig('user-1', 'tenant-1');
      expect(cfg).toMatchObject({ timezone: 'UTC', currency: 'USD' });
    });

    it('handles null settings', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        id: 'tenant-1',
        timezone: 'UTC',
        currency: 'USD',
        settings: null,
      });
      const cfg = await service.getConfig('user-1', 'tenant-1');
      expect(cfg).toMatchObject({ id: 'tenant-1', currency: 'USD' });
    });

    it('returns null when the tenant row is missing', async () => {
      prisma.tenants.findUnique.mockResolvedValue(null);
      expect(await service.getConfig('user-1', 'tenant-1')).toBeNull();
    });

    it('returns null when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.getConfig('user-1')).toBeNull();
      expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
    });
  });

  // ── getTier ─────────────────────────────────────────────────────────
  describe('getTier', () => {
    it('returns the tenant subscription tier', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        subscription_tier: 'premium',
      });
      expect(await service.getTier('user-1', 'tenant-1')).toEqual({
        tier: 'premium',
      });
    });

    it('returns { tier: null } when unset', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ subscription_tier: null });
      expect(await service.getTier('user-1', 'tenant-1')).toEqual({
        tier: null,
      });
    });

    it('returns { tier: null } when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.getTier('user-1')).toEqual({ tier: null });
    });
  });

  // ── getSchoolId ─────────────────────────────────────────────────────
  describe('getSchoolId', () => {
    it('returns the oldest school id scoped by tenant', async () => {
      prisma.schools.findFirst.mockResolvedValue({ id: 's1' });
      expect(await service.getSchoolId('user-1', 'tenant-1')).toEqual({
        school_id: 's1',
      });
      expect(prisma.schools.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1' },
          orderBy: { created_at: 'asc' },
        }),
      );
    });

    it('returns { school_id: null } when no school exists', async () => {
      prisma.schools.findFirst.mockResolvedValue(null);
      expect(await service.getSchoolId('user-1', 'tenant-1')).toEqual({
        school_id: null,
      });
    });

    it('returns { school_id: null } when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.getSchoolId('user-1')).toEqual({ school_id: null });
    });
  });

  // ── getSettings ─────────────────────────────────────────────────────
  describe('getSettings', () => {
    it('merges the primary school with tenant timezone/currency', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        id: 'tenant-1',
        name: 'Acme',
        timezone: 'Africa/Nairobi',
        currency: 'KES',
      });
      prisma.schools.findFirst.mockResolvedValue({
        id: 's1',
        name: 'Acme Primary',
        address: '1 Road',
        phone: '123',
        email: 'a@b.c',
        logo_url: 'http://x/y.png',
      });
      const s = await service.getSettings('user-1', 'tenant-1');
      expect(s).toEqual({
        id: 's1',
        name: 'Acme Primary',
        address: '1 Road',
        phone: '123',
        email: 'a@b.c',
        logo_url: 'http://x/y.png',
        timezone: 'Africa/Nairobi',
        currency: 'KES',
      });
    });

    it('falls back to tenant id/name and omits empty school fields', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        id: 'tenant-1',
        name: 'Acme',
        timezone: 'UTC',
        currency: 'USD',
      });
      prisma.schools.findFirst.mockResolvedValue(null);
      const s = await service.getSettings('user-1', 'tenant-1');
      expect(s).toEqual({
        id: 'tenant-1',
        name: 'Acme',
        timezone: 'UTC',
        currency: 'USD',
      });
    });

    it('returns null when the tenant row is missing', async () => {
      prisma.tenants.findUnique.mockResolvedValue(null);
      expect(await service.getSettings('user-1', 'tenant-1')).toBeNull();
      expect(prisma.schools.findFirst).not.toHaveBeenCalled();
    });

    it('returns null when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.getSettings('user-1')).toBeNull();
    });
  });
});
