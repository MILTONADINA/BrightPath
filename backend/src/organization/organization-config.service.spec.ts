import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationConfigService } from './organization-config.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OrganizationConfigService', () => {
  let service: OrganizationConfigService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    tenants: { findUnique: jest.fn() },
    schools: { findMany: jest.fn() },
    students: { groupBy: jest.fn() },
    staff: { groupBy: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationConfigService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<OrganizationConfigService>(OrganizationConfigService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ── getSchoolsWithCounts ────────────────────────────────────────────
  describe('getSchoolsWithCounts', () => {
    it('returns schools with student/staff counts using the JWT tenant', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', name: 'Main', is_active: true, organization_id: 'o1' },
        { id: 's2', name: 'Branch', is_active: false, organization_id: 'o2' },
      ]);
      mockPrisma.students.groupBy.mockResolvedValue([
        { organization_id: 'o1', _count: { id: 30 } },
      ]);
      mockPrisma.staff.groupBy.mockResolvedValue([
        { organization_id: 'o1', _count: { id: 5 } },
      ]);

      const result = await service.getSchoolsWithCounts('user-1', 'tenant-1');

      // JWT tenant used directly — no profile lookup
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(result).toEqual([
        {
          id: 's1',
          name: 'Main',
          status: 'active',
          student_count: 30,
          staff_count: 5,
        },
        {
          id: 's2',
          name: 'Branch',
          status: 'inactive',
          student_count: 0,
          staff_count: 0,
        },
      ]);
    });

    it('resolves tenant from profiles when JWT has no tenant_id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-9',
      });
      mockPrisma.schools.findMany.mockResolvedValue([]);
      mockPrisma.students.groupBy.mockResolvedValue([]);
      mockPrisma.staff.groupBy.mockResolvedValue([]);

      const result = await service.getSchoolsWithCounts('user-1');

      expect(mockPrisma.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        select: { tenant_id: true },
      });
      expect(mockPrisma.schools.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-9' } }),
      );
      expect(result).toEqual([]);
    });

    it('returns [] when no tenant resolves', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);

      const result = await service.getSchoolsWithCounts('user-1');

      expect(result).toEqual([]);
      expect(mockPrisma.schools.findMany).not.toHaveBeenCalled();
    });

    it('returns [] when profile exists but tenant_id is null', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      const result = await service.getSchoolsWithCounts('user-1');

      expect(result).toEqual([]);
    });
  });

  // ── getCountryPreset ────────────────────────────────────────────────
  describe('getCountryPreset', () => {
    it('returns the tenant country_preset_id', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        country_preset_id: 'KE',
      });

      const result = await service.getCountryPreset('user-1', 'tenant-1');

      expect(result).toEqual({ country_preset_id: 'KE' });
    });

    it('returns null country_preset_id when unset on the tenant', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        country_preset_id: null,
      });

      const result = await service.getCountryPreset('user-1', 'tenant-1');

      expect(result).toEqual({ country_preset_id: null });
    });

    it('returns null country_preset_id when tenant row missing', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue(null);

      const result = await service.getCountryPreset('user-1', 'tenant-1');

      expect(result).toEqual({ country_preset_id: null });
    });

    it('returns null country_preset_id when no tenant resolves', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);

      const result = await service.getCountryPreset('user-1');

      expect(result).toEqual({ country_preset_id: null });
      expect(mockPrisma.tenants.findUnique).not.toHaveBeenCalled();
    });
  });

  // ── getTenantConfig ─────────────────────────────────────────────────
  describe('getTenantConfig', () => {
    it('returns the config envelope from tenants.settings.config', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        settings: { config: { theme: 'dark', locale: 'en' } },
      });

      const result = await service.getTenantConfig(
        'user-1',
        'tenant-1',
        'tenant-1',
      );

      expect(result).toEqual({ config: { theme: 'dark', locale: 'en' } });
    });

    it('returns empty config when settings has no config key', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({ settings: {} });

      const result = await service.getTenantConfig(
        'user-1',
        'tenant-1',
        'tenant-1',
      );

      expect(result).toEqual({ config: {} });
    });

    it('returns empty config when settings is null', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({ settings: null });

      const result = await service.getTenantConfig(
        'user-1',
        'tenant-1',
        'tenant-1',
      );

      expect(result).toEqual({ config: {} });
    });

    it('returns empty config when tenant row missing', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue(null);

      const result = await service.getTenantConfig(
        'user-1',
        'tenant-1',
        'tenant-1',
      );

      expect(result).toEqual({ config: {} });
    });

    it('refuses cross-tenant reads (requested != resolved)', async () => {
      const result = await service.getTenantConfig(
        'user-1',
        'other-tenant',
        'tenant-1',
      );

      expect(result).toEqual({ config: {} });
      expect(mockPrisma.tenants.findUnique).not.toHaveBeenCalled();
    });

    it('returns empty config when no tenant resolves', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);

      const result = await service.getTenantConfig('user-1', 'tenant-1');

      expect(result).toEqual({ config: {} });
      expect(mockPrisma.tenants.findUnique).not.toHaveBeenCalled();
    });

    it('resolves tenant from profile then matches requested tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-7',
      });
      mockPrisma.tenants.findUnique.mockResolvedValue({
        settings: { config: { a: 1 } },
      });

      const result = await service.getTenantConfig('user-1', 'tenant-7');

      expect(result).toEqual({ config: { a: 1 } });
    });
  });
});
