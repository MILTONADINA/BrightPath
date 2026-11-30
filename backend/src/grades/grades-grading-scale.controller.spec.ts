import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { withGradingSystemsFindMany } from './grading-systems-findmany.spec-helper';
import { GradesGradingScaleController } from './grades-grading-scale.controller';
import { GradesGradingScaleService } from './grades-grading-scale.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ForbiddenException } from '@nestjs/common';
import { TranscriptReadinessController } from './transcript-readiness.controller';
import { TranscriptReadinessService } from './transcript-readiness.service';

describe('GradesGradingScaleController + Service', () => {
  let controller: GradesGradingScaleController;
  let service: GradesGradingScaleService;

  const mockPrisma = {
    grading_systems: withGradingSystemsFindMany({
      findFirst: jest.fn(),
      upsert: jest.fn(),
      create: jest.fn(),
    }),
    $executeRaw: jest.fn(),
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

  const req = {
    user: { tenant_id: 'tenant-1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as unknown as RoleScopedRequest;

  describe('getEffectiveScale', () => {
    // getScale() reads the `system_type: 'letter'` row; every letter the server
    // WRITES comes from loadGradeRanges(), which reads `is_active + is_default`.
    // Clients that letter an aggregate must read the same ladder the server
    // stamps with, or one screen shows two grading systems.
    it('returns the is_active+is_default row the server stamps letters with', async () => {
      mockPrisma.grading_systems.findFirst.mockResolvedValueOnce({
        grade_ranges: [
          { grade: 'DIST', min_score: 80, max_score: 100, points: 5 },
          { grade: 'PASS', min_score: 40, max_score: 79, points: 2 },
        ],
      });

      const result = await controller.getEffectiveScale(req, {});

      expect(mockPrisma.grading_systems.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            organization_id: null,
            is_active: true,
            is_default: true,
          },
        }),
      );
      expect(result).toEqual([
        {
          grade: 'DIST',
          min_score: 80,
          max_score: 100,
          points: 5,
          description: null,
          is_active: true,
        },
        {
          grade: 'PASS',
          min_score: 40,
          max_score: 79,
          points: 2,
          description: null,
          is_active: true,
        },
      ]);
    });

    it('accepts the camelCase aliases legacy producers persist', async () => {
      mockPrisma.grading_systems.findFirst.mockResolvedValueOnce({
        grade_ranges: [{ letter: 'A', minScore: 90, maxScore: 100 }],
      });

      await expect(controller.getEffectiveScale(req, {})).resolves.toEqual([
        {
          grade: 'A',
          min_score: 90,
          max_score: 100,
          points: 0,
          description: null,
          is_active: true,
        },
      ]);
    });

    // A band persisted before the flag existed has no is_active key. Treating
    // that as inactive would erase the whole ladder for older tenants.
    it('treats a missing is_active as active and honours an explicit false', async () => {
      mockPrisma.grading_systems.findFirst.mockResolvedValueOnce({
        grade_ranges: [
          { grade: 'A', min_score: 90, max_score: 100 },
          { grade: 'RETIRED', min_score: 0, max_score: 10, is_active: false },
        ],
      });

      const result = await controller.getEffectiveScale(req, {});

      expect(result.map((b) => b.is_active)).toEqual([true, false]);
    });

    it('returns [] when the tenant has no active grading system', async () => {
      mockPrisma.grading_systems.findFirst.mockResolvedValue(null);
      await expect(controller.getEffectiveScale(req, {})).resolves.toEqual([]);
    });
  });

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
    it('denies school-scoped authority before persisting a tenant-global band', () => {
      const scopedReq = {
        user: { sub: 'u-1', tenant_id: 'tenant-1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      } as unknown as RoleScopedRequest;

      expect(() =>
        controller.upsertBand(
          { grade: 'A', min_score: 80, max_score: 100 },
          scopedReq,
        ),
      ).toThrow(ForbiddenException);
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('merges a single band via ONE atomic UPDATE scoped to tenant (no read-modify-write)', async () => {
      // Existing row → the atomic UPDATE reports 1 row affected.
      mockPrisma.$executeRaw.mockResolvedValue(1);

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

      // The merge happens in SQL — never a JS read (findFirst) followed by a
      // whole-array write (upsert/create), which is what allowed clobbering.
      expect(mockPrisma.grading_systems.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.grading_systems.upsert).not.toHaveBeenCalled();
      expect(mockPrisma.grading_systems.create).not.toHaveBeenCalled();
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1);

      const sql = mockPrisma.$executeRaw.mock.calls[0][0];
      const text = (sql.strings as string[]).join(' ');
      expect(text).toContain('UPDATE grading_systems');
      expect(text).toContain('jsonb_agg');
      // All inputs are bound params (never interpolated into the SQL text).
      const values = sql.values as unknown[];
      expect(values).toContain('tenant-1'); // tenant scope
      expect(values).toContain('A'); // incoming grade to drop-then-replace
      expect(
        values.some((v) => typeof v === 'string' && v.includes('"grade":"A"')),
      ).toBe(true); // the new band JSON, bound not inlined
      expect(result.success).toBe(true);
      expect(result.band.min_score).toBe(85);
    });

    it('creates the first band when no scale exists yet', async () => {
      // Atomic UPDATE affects 0 rows → fall back to create().
      mockPrisma.$executeRaw.mockResolvedValue(0);
      mockPrisma.grading_systems.create.mockResolvedValue({});

      await service.upsertBand(
        { grade: 'A', min_score: 80, max_score: 100, points: 4 },
        'tenant-1',
      );

      const createArg = mockPrisma.grading_systems.create.mock.calls[0][0];
      expect(createArg.data.tenant_id).toBe('tenant-1');
      expect(createArg.data.system_type).toBe('letter');
      expect(createArg.data.grade_ranges).toHaveLength(1);
    });

    it('falls back to the atomic merge if a concurrent writer wins the create race (P2002)', async () => {
      // First atomic UPDATE finds no row (0), create loses the race (P2002),
      // then the retry atomic UPDATE lands the band on the row the winner made.
      mockPrisma.$executeRaw.mockResolvedValueOnce(0).mockResolvedValueOnce(1);
      const p2002 = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        { code: 'P2002', clientVersion: 'test' },
      );
      mockPrisma.grading_systems.create.mockRejectedValue(p2002);

      const result = await service.upsertBand(
        { grade: 'B', min_score: 60, max_score: 79, points: 3 },
        'tenant-1',
      );

      expect(mockPrisma.grading_systems.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(2); // initial + retry
      expect(result).toEqual({
        success: true,
        band: {
          grade: 'B',
          min_score: 60,
          max_score: 79,
          points: 3,
          description: null,
          is_active: true,
        },
      });
    });

    // Concurrency lock: two per-band submissions must NOT clobber each other.
    // The old code did findFirst → mutate array in JS → upsert whole array, so
    // the second writer overwrote the first's band (lost update). Now each write
    // is a single atomic UPDATE that merges DB-side, so both bands survive.
    it('does not clobber concurrent bands — each write is one atomic merge, no shared JS read', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1); // both hit the existing row

      await Promise.all([
        service.upsertBand(
          { grade: 'A', min_score: 90, max_score: 100, points: 4 },
          'tenant-1',
        ),
        service.upsertBand(
          { grade: 'B', min_score: 80, max_score: 89, points: 3 },
          'tenant-1',
        ),
      ]);

      // No read-modify-write path was taken by EITHER writer.
      expect(mockPrisma.grading_systems.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.grading_systems.upsert).not.toHaveBeenCalled();
      // Two independent atomic merges — neither reads the other's in-flight array.
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(2);
      const grades = mockPrisma.$executeRaw.mock.calls.map((c) => {
        const values = c[0].values as unknown[];
        return values.find((v) => v === 'A' || v === 'B');
      });
      expect(grades).toEqual(expect.arrayContaining(['A', 'B']));
    });
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.1 (BP-BLUEPRINT-0579-001), through the routes: an
 * unconfigured institution reads an empty grade scale from GET grading/scale and
 * GET grading/scale/effective, and GET grades/transcript-readiness/:operation answers
 * not_configured for grade mapping, GPA, the official transcript and the fee.
 */
describe('GradesGradingScaleController', () => {
  const ANCHOR_TENANT = 'tenant-unconfigured';

  function unconfiguredPrisma(): PrismaService {
    const model = {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    };
    return new Proxy({}, { get: () => model }) as unknown as PrismaService;
  }

  it('BP-BLUEPRINT-0579-AC-001 infers no 4.0 scale fee or official transcript authority for an unconfigured institution', async () => {
    const prisma = unconfiguredPrisma();
    const scaleController = new GradesGradingScaleController(
      new GradesGradingScaleService(prisma),
    );
    const readinessController = new TranscriptReadinessController(
      new TranscriptReadinessService(prisma),
    );
    const req = {
      user: { sub: 'registrar-1', tenant_id: ANCHOR_TENANT },
    } as unknown as RoleScopedRequest;

    await expect(scaleController.getScale(req)).resolves.toEqual([]);
    await expect(scaleController.getEffectiveScale(req, {})).resolves.toEqual(
      [],
    );

    const answers = await Promise.all(
      (['grade_mapping', 'gpa', 'official_transcript', 'fee'] as const).map(
        (operation) =>
          readinessController.check({ operation } as never, {} as never, req),
      ),
    );
    for (const answer of answers) {
      expect(answer.status).toBe('not_configured');
    }
    expect(answers[1]).toMatchObject({
      operation: 'gpa',
      missing: ['grading_scale', 'gpa_rule'],
    });
    expect(answers[2]).toMatchObject({
      operation: 'official_transcript',
      missing: expect.arrayContaining(['issuer_schema', 'disclosure_policy']),
    });
    expect(answers[3]).toMatchObject({
      operation: 'fee',
      missing: ['fee_schedule'],
    });
    // Nothing reported a scale maximum: no band, no points, no 4.0.
    expect(JSON.stringify(answers)).not.toContain('4.0');
  });
});
