import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalService } from './principal.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PrincipalService', () => {
  let service: PrincipalService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    staff: { count: jest.fn() },
    students: { count: jest.fn() },
    user_roles: { count: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrincipalService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<PrincipalService>(PrincipalService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('resolveTenantId', () => {
    it('returns the JWT tenant id when present', async () => {
      expect(await service.resolveTenantId('t-1', 'u-1')).toBe('t-1');
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('returns empty string when no tenant and no user', async () => {
      expect(await service.resolveTenantId(undefined, undefined)).toBe('');
    });

    it('looks up profile tenant when only userId given', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-2' });
      expect(await service.resolveTenantId(undefined, 'u-1')).toBe('t-2');
    });

    it('returns empty string when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.resolveTenantId(undefined, 'u-1')).toBe('');
    });
  });

  describe('recipientCounts', () => {
    it('returns zeros when tenant is empty', async () => {
      expect(await service.recipientCounts('')).toEqual({
        staff: 0,
        students: 0,
        parents: 0,
      });
      expect(mockPrisma.staff.count).not.toHaveBeenCalled();
    });

    it('aggregates staff, active students and parent/guardian roles', async () => {
      mockPrisma.staff.count.mockResolvedValue(12);
      mockPrisma.students.count.mockResolvedValue(340);
      mockPrisma.user_roles.count.mockResolvedValue(280);

      const result = await service.recipientCounts('t-1');
      expect(result).toEqual({ staff: 12, students: 340, parents: 280 });
      expect(mockPrisma.students.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ current_status: 'active' }),
        }),
      );
      expect(mockPrisma.user_roles.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            role: { in: ['parent', 'guardian'] },
          }),
        }),
      );
    });
  });

  describe('broadcastRecipientCounts', () => {
    it('maps counts into audience buckets with union total', async () => {
      mockPrisma.staff.count.mockResolvedValue(12);
      mockPrisma.students.count.mockResolvedValue(340);
      mockPrisma.user_roles.count.mockResolvedValue(280);

      expect(await service.broadcastRecipientCounts('t-1')).toEqual({
        all: 632,
        all_parents: 280,
        all_staff: 12,
        all_students: 340,
      });
    });

    it('returns zero buckets when tenant is empty', async () => {
      expect(await service.broadcastRecipientCounts('')).toEqual({
        all: 0,
        all_parents: 0,
        all_staff: 0,
        all_students: 0,
      });
    });
  });

  describe('systemAlerts', () => {
    it('returns [] when tenant is empty', () => {
      expect(service.systemAlerts('')).toEqual([]);
    });

    it('returns [] (no system_alerts table) for a real tenant', () => {
      expect(service.systemAlerts('t-1')).toEqual([]);
    });
  });
});
