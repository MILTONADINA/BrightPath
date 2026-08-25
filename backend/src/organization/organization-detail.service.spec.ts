import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationDetailService } from './organization-detail.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OrganizationDetailService', () => {
  let service: OrganizationDetailService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    tenants: { findUnique: jest.fn() },
    schools: { findFirst: jest.fn() },
    students: { findMany: jest.fn() },
    student_guardians: { findMany: jest.fn() },
    guardians: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationDetailService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<OrganizationDetailService>(OrganizationDetailService);
    mockPrisma.guardians.findMany.mockResolvedValue([]);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ── getDetailedConfig ───────────────────────────────────────────────
  describe('getDetailedConfig', () => {
    it('merges settings.config over tenant localization columns', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        id: 'tenant-1',
        timezone: 'Africa/Nairobi',
        currency: 'KES',
        settings: {
          config: { primary_color: '#fff', logo_url: 'x.png' },
        },
      });

      const result = await service.getDetailedConfig('user-1', 'tenant-1');

      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(result).toEqual({
        id: 'tenant-1',
        tenant_id: 'tenant-1',
        timezone: 'Africa/Nairobi',
        currency: 'KES',
        primary_color: '#fff',
        logo_url: 'x.png',
      });
    });

    it('lets config override tenant timezone/currency', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        id: 'tenant-1',
        timezone: 'Africa/Nairobi',
        currency: 'KES',
        settings: { config: { timezone: 'Africa/Lagos', currency: 'NGN' } },
      });

      const result = await service.getDetailedConfig('user-1', 'tenant-1');

      expect(result.timezone).toBe('Africa/Lagos');
      expect(result.currency).toBe('NGN');
    });

    it('handles null settings', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        id: 'tenant-1',
        timezone: 'Africa/Nairobi',
        currency: 'KES',
        settings: null,
      });

      const result = await service.getDetailedConfig('user-1', 'tenant-1');

      expect(result).toEqual({
        id: 'tenant-1',
        tenant_id: 'tenant-1',
        timezone: 'Africa/Nairobi',
        currency: 'KES',
      });
    });

    it('returns tenant_id-only default when tenant row missing', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue(null);

      const result = await service.getDetailedConfig('user-1', 'tenant-1');

      expect(result).toEqual({ id: null, tenant_id: 'tenant-1' });
    });

    it('returns null default when no tenant resolves', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);

      const result = await service.getDetailedConfig('user-1');

      expect(result).toEqual({ id: null, tenant_id: null });
      expect(mockPrisma.tenants.findUnique).not.toHaveBeenCalled();
    });

    it('resolves tenant from profile when JWT has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-9',
      });
      mockPrisma.tenants.findUnique.mockResolvedValue({
        id: 'tenant-9',
        timezone: 'Africa/Nairobi',
        currency: 'KES',
        settings: {},
      });

      const result = await service.getDetailedConfig('user-1');

      expect(mockPrisma.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        select: { tenant_id: true },
      });
      expect(result.tenant_id).toBe('tenant-9');
    });
  });

  // ── getTranslations ─────────────────────────────────────────────────
  describe('getTranslations', () => {
    const stored = [
      {
        id: 't1',
        tenant_id: 'tenant-1',
        key: 'a',
        language: 'sw',
        value: 'A',
        created_at: 'x',
        updated_at: 'x',
      },
      {
        id: 't2',
        tenant_id: 'tenant-1',
        key: 'b',
        language: 'en',
        value: 'B',
        created_at: 'x',
        updated_at: 'x',
      },
    ];

    it('returns [] for a resolved tenant with no stored translations', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({ settings: null });
      const result = await service.getTranslations('user-1', 'sw', 'tenant-1');
      expect(result).toEqual([]);
    });

    it('returns all stored overrides when no language is passed', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        settings: { translations: stored },
      });
      const result = await service.getTranslations(
        'user-1',
        undefined,
        'tenant-1',
      );
      expect(result).toHaveLength(2);
    });

    it('filters stored overrides by language', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        settings: { translations: stored },
      });
      const result = await service.getTranslations('user-1', 'sw', 'tenant-1');
      expect(result).toEqual([stored[0]]);
    });

    it('returns [] when no tenant resolves', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      const result = await service.getTranslations('user-1', 'sw');
      expect(result).toEqual([]);
    });
  });

  // ── getSchoolParents ────────────────────────────────────────────────
  describe('getSchoolParents', () => {
    const tenantWideScope = { tenantWide: true, organizationIds: [] };

    it('returns distinct guardians for a school in the caller tenant', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue({ organization_id: 'o1' });
      mockPrisma.guardians.findMany.mockResolvedValue([
        {
          id: 'g1',
          user_id: 'u1',
          first_name: 'Jane',
          last_name: 'Doe',
          email: 'jane@x.com',
          phone_primary: '0700',
          student_guardians: [{ relationship: 'mother' }],
        },
        {
          id: 'g2',
          user_id: null,
          first_name: 'John',
          last_name: 'Smith',
          email: null,
          phone_primary: '0711',
          student_guardians: [{ relationship: 'guardian' }],
        },
      ]);

      const result = await service.getSchoolParents(
        'user-1',
        'school-1',
        'tenant-1',
        tenantWideScope,
      );

      expect(mockPrisma.schools.findFirst).toHaveBeenCalledWith({
        where: { id: 'school-1', tenant_id: 'tenant-1' },
        select: { organization_id: true },
      });

      // HIGH PII clamp: the guardians projection must be a narrow `select`
      // (never a bare `include`) and must EXCLUDE the sensitive columns so
      // national_id / address / occupation / employer / work_phone never load.
      const guardianArgs = mockPrisma.guardians.findMany.mock.calls[0][0];
      expect(guardianArgs.include).toBeUndefined();
      expect(guardianArgs.select).toEqual(
        expect.objectContaining({
          id: true,
          user_id: true,
          first_name: true,
          last_name: true,
          email: true,
          phone_primary: true,
        }),
      );
      const projected = Object.keys(guardianArgs.select);
      for (const banned of [
        'national_id',
        'address',
        'city',
        'postal_code',
        'occupation',
        'employer',
        'work_phone',
        'phone_secondary',
      ]) {
        expect(projected).not.toContain(banned);
      }

      expect(result).toEqual([
        {
          id: 'g1',
          user_id: 'u1',
          full_name: 'Jane Doe',
          email: 'jane@x.com',
          phone: '0700',
          relationship: 'mother',
        },
        {
          id: 'g2',
          user_id: null,
          full_name: 'John Smith',
          email: null,
          phone: '0711',
          relationship: 'guardian',
        },
      ]);
    });

    it('returns [] when the school is not in the caller tenant', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue(null);

      const result = await service.getSchoolParents(
        'user-1',
        'school-x',
        'tenant-1',
        tenantWideScope,
      );

      expect(result).toEqual([]);
      expect(mockPrisma.students.findMany).not.toHaveBeenCalled();
    });

    it('returns [] when the school has no organization_id', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue({ organization_id: null });

      const result = await service.getSchoolParents(
        'user-1',
        'school-1',
        'tenant-1',
        tenantWideScope,
      );

      expect(result).toEqual([]);
      expect(mockPrisma.students.findMany).not.toHaveBeenCalled();
    });

    it('returns [] when the school has no linked guardians', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue({ organization_id: 'o1' });

      const result = await service.getSchoolParents(
        'user-1',
        'school-1',
        'tenant-1',
        tenantWideScope,
      );

      expect(result).toEqual([]);
      expect(mockPrisma.guardians.findMany).toHaveBeenCalled();
    });

    it('preserves same-school access and rejects a sibling school', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue({
        organization_id: 'school-A',
      });

      await expect(
        service.getSchoolParents('user-1', 'school-1', 'tenant-1', {
          tenantWide: false,
          organizationIds: ['school-A'],
        }),
      ).resolves.toEqual([]);
      await expect(
        service.getSchoolParents('user-1', 'school-1', 'tenant-1', {
          tenantWide: false,
          organizationIds: ['school-B'],
        }),
      ).rejects.toThrow('not scoped to that school');
    });

    it('INV-TRUTH-004 selects final guardians before applying the cap', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue({ organization_id: 'o1' });
      mockPrisma.students.findMany.mockResolvedValue(
        Array.from({ length: 1000 }, (_, index) => ({
          id: `student-${index}`,
        })),
      );
      mockPrisma.student_guardians.findMany.mockResolvedValue(
        Array.from({ length: 1000 }, () => ({
          relationship: 'parent',
          guardians: {
            id: 'same-guardian',
            user_id: 'same-user',
            first_name: 'Same',
            last_name: 'Guardian',
            email: null,
            phone_primary: null,
          },
        })),
      );
      mockPrisma.guardians.findMany.mockResolvedValue([
        {
          id: 'guardian-after-cap',
          user_id: 'late-user',
          first_name: 'Late',
          last_name: 'Guardian',
          email: 'late@example.test',
          phone_primary: '0700',
          student_guardians: [{ relationship: 'mother' }],
        },
      ]);

      const result = await service.getSchoolParents(
        'user-1',
        'school-1',
        'tenant-1',
        tenantWideScope,
      );

      expect(result.map((parent) => parent.id)).toContain('guardian-after-cap');
      expect(mockPrisma.guardians.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 'tenant-1',
        student_guardians: {
          some: {
            tenant_id: 'tenant-1',
            students: {
              tenant_id: 'tenant-1',
              organization_id: 'o1',
              deleted_at: null,
            },
          },
        },
      });
    });

    it('returns [] when no tenant resolves', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);

      const result = await service.getSchoolParents('user-1', 'school-1');

      expect(result).toEqual([]);
      expect(mockPrisma.schools.findFirst).not.toHaveBeenCalled();
    });
  });
});
