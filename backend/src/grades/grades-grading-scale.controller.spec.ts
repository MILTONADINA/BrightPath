import { Test, TestingModule } from '@nestjs/testing';
import { GradesGradingScaleController } from './grades-grading-scale.controller';
import { GradesGradingScaleService } from './grades-grading-scale.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('GradesGradingScaleController + Service', () => {
  let controller: GradesGradingScaleController;
  let service: GradesGradingScaleService;

  const mockPrisma = {
    grading_systems: {
      findFirst: jest.fn(),
      upsert: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesGradingScaleController],
      providers: [
        GradesGradingScaleService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(GradesGradingScaleController);
    service = module.get(GradesGradingScaleService);
  });

  afterEach(() => jest.clearAllMocks());

  const req = { user: { tenant_id: 'tenant-1' } } as unknown as Request;

  it('should be defined', () => {
    expect(controller).toBeDefined();
    expect(service).toBeDefined();
  });

  describe('getScale', () => {
    it('returns the grade_ranges array scoped to the JWT tenant', async () => {
      mockPrisma.grading_systems.findFirst.mockResolvedValue({
        grade_ranges: [{ grade: 'A', min_score: 80 }],
      });
      const result = await controller.getScale(req);
      expect(mockPrisma.grading_systems.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', system_type: 'letter' },
        select: { grade_ranges: true },
      });
      expect(result).toEqual([{ grade: 'A', min_score: 80 }]);
    });

    it('returns [] when no system or ranges exist', async () => {
      mockPrisma.grading_systems.findFirst.mockResolvedValue(null);
      expect(await service.getScale('tenant-1')).toEqual([]);
    });
  });

  describe('upsertBand', () => {
    it('merges a single band by grade label and upserts scoped to tenant', async () => {
      mockPrisma.grading_systems.findFirst.mockResolvedValue({
        grade_ranges: [
          { grade: 'A', min_score: 80, max_score: 100, points: 4 },
          { grade: 'B', min_score: 60, max_score: 79, points: 3 },
        ],
      });
      mockPrisma.grading_systems.upsert.mockResolvedValue({});

      const result = await controller.upsertBand(
        {
          grade: 'A',
          min_score: 85,
          max_score: 100,
          points: 4,
          is_active: true,
        },
        req,
      );

      const upsertArg = mockPrisma.grading_systems.upsert.mock.calls[0][0];
      expect(upsertArg.where).toEqual({
        tenant_id_system_type: {
          tenant_id: 'tenant-1',
          system_type: 'letter',
        },
      });
      const ranges = upsertArg.update.grade_ranges as Array<{
        grade: string;
        min_score: number;
      }>;
      // A replaced (not duplicated), B retained → still 2 bands
      expect(ranges).toHaveLength(2);
      expect(ranges.find((b) => b.grade === 'A')?.min_score).toBe(85);
      expect(result.success).toBe(true);
    });

    it('creates the first band when no scale exists yet', async () => {
      mockPrisma.grading_systems.findFirst.mockResolvedValue(null);
      mockPrisma.grading_systems.upsert.mockResolvedValue({});

      await service.upsertBand(
        { grade: 'A', min_score: 80, max_score: 100, points: 4 },
        'tenant-1',
      );

      const upsertArg = mockPrisma.grading_systems.upsert.mock.calls[0][0];
      expect(upsertArg.create.grade_ranges).toHaveLength(1);
    });
  });
});
