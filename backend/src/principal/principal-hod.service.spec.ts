import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalHodService } from './principal-hod.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PrincipalHodService', () => {
  let service: PrincipalHodService;

  const mockPrisma = {
    user_roles: { findMany: jest.fn() },
    hod_assignments: { findMany: jest.fn() },
    profiles: { findMany: jest.fn() },
    staff: { findMany: jest.fn() },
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
});
