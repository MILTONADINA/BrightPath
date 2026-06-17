import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalHodService } from './principal-hod.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PrincipalHodService', () => {
  let service: PrincipalHodService;

  const mockPrisma = {
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    hod_assignments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    profiles: { findMany: jest.fn(), findFirst: jest.fn() },
    staff: { findMany: jest.fn(), findFirst: jest.fn() },
    departments: { findFirst: jest.fn() },
    tenants: { findUnique: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrincipalHodService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<PrincipalHodService>(PrincipalHodService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('orphanedHods', () => {
    it('returns [] when tenant is empty', async () => {
      expect(await service.orphanedHods('')).toEqual([]);
      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
    });

    it('returns [] when there are no HOD-role users', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([]);
      expect(await service.orphanedHods('t-1')).toEqual([]);
      expect(mockPrisma.hod_assignments.findMany).not.toHaveBeenCalled();
    });

    it('returns [] when every HOD has an active assignment', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { user_id: 'u1' },
        { user_id: 'u1' },
      ]);
      mockPrisma.hod_assignments.findMany.mockResolvedValue([
        { user_id: 'u1' },
      ]);
      expect(await service.orphanedHods('t-1')).toEqual([]);
      expect(mockPrisma.profiles.findMany).not.toHaveBeenCalled();
    });

    it('returns orphaned HODs enriched with profile and staff number', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { user_id: 'u1' },
        { user_id: 'u2' },
        { user_id: 'u3' },
      ]);
      // u1 has an active assignment; u2 and u3 are orphaned.
      mockPrisma.hod_assignments.findMany.mockResolvedValue([
        { user_id: 'u1' },
      ]);
      mockPrisma.profiles.findMany.mockResolvedValue([
        { id: 'u2', full_name: 'Jane Doe', email: 'jane@x.io' },
        { id: 'u3', full_name: null, email: null },
      ]);
      mockPrisma.staff.findMany.mockResolvedValue([
        { user_id: 'u2', staff_number: 'EMP-2' },
      ]);

      const result = await service.orphanedHods('t-1');
      expect(result).toEqual([
        {
          user_id: 'u2',
          full_name: 'Jane Doe',
          email: 'jane@x.io',
          employee_number: 'EMP-2',
        },
        {
          user_id: 'u3',
          full_name: '',
          email: '',
          employee_number: undefined,
        },
      ]);
      expect(mockPrisma.hod_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ end_date: null }),
        }),
      );
    });

    it('includes hod_tvet role users and skips enrichment when none orphaned', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue([{ user_id: 'u9' }]);
      mockPrisma.hod_assignments.findMany.mockResolvedValue([
        { user_id: 'u9' },
      ]);
      const result = await service.orphanedHods('t-1');
      expect(result).toEqual([]);
      expect(mockPrisma.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            role: { in: ['hod', 'hod_tvet'] },
          }),
        }),
      );
    });
  });

  describe('assignHod', () => {
    it('rejects an empty tenant', async () => {
      await expect(service.assignHod('', 'd1', 'u1')).rejects.toThrow(
        'Tenant context required',
      );
    });

    it('throws NotFound when the department is not in the tenant', async () => {
      mockPrisma.departments.findFirst.mockResolvedValue(null);
      await expect(service.assignHod('t-1', 'd1', 'u1')).rejects.toThrow(
        'Department not found',
      );
    });

    it('R15-01: rejects a hod_id with no tenant footprint (cross-tenant FK)', async () => {
      mockPrisma.departments.findFirst.mockResolvedValue({ id: 'd1' });
      // No user_roles/staff/profiles row in this tenant for the foreign user.
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.profiles.findFirst.mockResolvedValue(null);

      await expect(
        service.assignHod('t-1', 'd1', 'foreign-user'),
      ).rejects.toThrow('User not found in tenant');
      expect(mockPrisma.hod_assignments.create).not.toHaveBeenCalled();
    });

    it('creates a new open assignment dated the tenant-LOCAL calendar date', async () => {
      mockPrisma.departments.findFirst.mockResolvedValue({ id: 'd1' });
      // User is a member of the tenant (via user_roles).
      mockPrisma.user_roles.findFirst.mockResolvedValue({ id: 'ur1' });
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.profiles.findFirst.mockResolvedValue(null);
      mockPrisma.hod_assignments.findFirst.mockResolvedValue(null);
      mockPrisma.hod_assignments.create.mockResolvedValue({ id: 'ha1' });
      // Tenant in EAT (UTC+3); the clock is 23:30 UTC on 2026-06-15, which is
      // 02:30 on 2026-06-16 locally. A naive `new Date()` -> @db.Date would
      // truncate to the UTC day (2026-06-15) — one day early.
      mockPrisma.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00.000Z'));

      const result = await service.assignHod('t-1', 'd1', 'u1');
      expect(result).toEqual({ id: 'ha1' });
      expect(mockPrisma.user_roles.findFirst).toHaveBeenCalledWith({
        where: { user_id: 'u1', tenant_id: 't-1' },
        select: { id: true },
      });
      expect(mockPrisma.hod_assignments.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't-1',
          department_id: 'd1',
          user_id: 'u1',
          // Tenant-local calendar date as a YYYY-MM-DD string (not the UTC day).
          start_date: '2026-06-16',
        }),
      });
      jest.useRealTimers();
    });

    it('accepts a user who is a member only via staff (not user_roles)', async () => {
      mockPrisma.departments.findFirst.mockResolvedValue({ id: 'd1' });
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 's1' });
      mockPrisma.profiles.findFirst.mockResolvedValue(null);
      mockPrisma.hod_assignments.findFirst.mockResolvedValue(null);
      mockPrisma.hod_assignments.create.mockResolvedValue({ id: 'ha2' });

      const result = await service.assignHod('t-1', 'd1', 'u2');
      expect(result).toEqual({ id: 'ha2' });
      expect(mockPrisma.hod_assignments.create).toHaveBeenCalled();
    });

    it('is idempotent: returns the existing open assignment without creating', async () => {
      mockPrisma.departments.findFirst.mockResolvedValue({ id: 'd1' });
      mockPrisma.user_roles.findFirst.mockResolvedValue({ id: 'ur1' });
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.profiles.findFirst.mockResolvedValue(null);
      mockPrisma.hod_assignments.findFirst.mockResolvedValue({
        id: 'existing',
      });

      const result = await service.assignHod('t-1', 'd1', 'u1');
      expect(result).toEqual({ id: 'existing' });
      expect(mockPrisma.hod_assignments.create).not.toHaveBeenCalled();
    });
  });
});
