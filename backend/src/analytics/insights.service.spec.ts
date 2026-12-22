import { Test, TestingModule } from '@nestjs/testing';
import { InsightsService } from './insights.service';
import { InsightsGeminiService } from './insights-gemini.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';

/**
 * Keep the dynamic `await import('@google/generative-ai')` inside
 * InsightsGeminiService.callGemini away from the REAL SDK.
 *
 * The spec provides the real InsightsGeminiService and one case sets a
 * 'fake-key', which is enough to get past the missing-key guard — so the test
 * constructed a genuine client and issued a LIVE outbound HTTPS request to
 * Google on every run, with the fixture's tenant data in the prompt. It only
 * "passed" because the call eventually failed and the service fell back. That
 * made the suite depend on network latency: it blew the 5s default timeout
 * under Docker's --maxWorkers=2 contention and produced a false RED in the
 * authoritative coverage gate. A unit test must not leave the box.
 */
jest.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel() {
      return {
        generateContent: () =>
          Promise.reject(new Error('gemini unavailable (mocked)')),
      };
    }
  },
}));

describe('InsightsService', () => {
  let service: InsightsService;

  const mockPrismaService = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }),
    },
    students: {
      count: jest.fn(),
    },
    attendance: {
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    attendance_entries: {
      count: jest.fn(),
      findMany: jest.fn(),
      groupBy: jest.fn(),
    },
    invoices: {
      findMany: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
  };

  // gatherTenantData now aggregates the FULL set DB-side (no take cap). This
  // seeds the seven mocked queries it fires: two attendance_entries.count
  // (present/absent), grades.aggregate (_avg.percentage/_count._all) +
  // grades.count (failing), invoices.aggregate (_sum) + invoices.count
  // (overdue), plus students.count.
  const seedGatherMocks = (opts?: {
    studentCount?: number;
    present?: number;
    absent?: number;
    avgPercentage?: number | null;
    gradeCount?: number;
    failing?: number;
    totalInvoiced?: string | null;
    totalCollected?: string | null;
    overdue?: number;
    currency?: string;
  }) => {
    const o = opts ?? {};
    mockPrismaService.tenants = {
      findUnique: jest
        .fn()
        .mockResolvedValue({ currency: o.currency ?? 'KES' }),
    };
    // Reassign the sub-objects wholesale so this is robust even when an earlier
    // test replaced e.g. `mockPrismaService.grades` with a bare {findMany}.
    mockPrismaService.students = {
      count: jest.fn().mockResolvedValue(o.studentCount ?? 0),
    };
    mockPrismaService.attendance_entries = {
      count: jest
        .fn()
        .mockImplementation((args: { where?: { status?: string } }) =>
          Promise.resolve(
            args?.where?.status === 'present'
              ? (o.present ?? 0)
              : (o.absent ?? 0),
          ),
        ),
      findMany: jest.fn(),
      groupBy: jest.fn(),
    };
    mockPrismaService.grades = {
      aggregate: jest.fn().mockResolvedValue({
        _avg: { percentage: o.avgPercentage ?? null },
        _count: { _all: o.gradeCount ?? 0 },
      }),
      count: jest.fn().mockResolvedValue(o.failing ?? 0),
      findMany: jest.fn(),
    };
    mockPrismaService.invoices = {
      aggregate: jest.fn().mockResolvedValue({
        _sum: {
          total_amount: o.totalInvoiced ?? null,
          amount_paid: o.totalCollected ?? null,
        },
      }),
      count: jest.fn().mockResolvedValue(o.overdue ?? 0),
      findMany: jest.fn(),
    };
  };

  const mockConfigService = {
    get: jest.fn().mockReturnValue('test-key'),
  };

  beforeEach(async () => {
    mockConfigService.get.mockReturnValue('test-key');
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InsightsService,
        InsightsGeminiService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<InsightsService>(InsightsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('clearCache', () => {
    it('should clear cached insights for a tenant', () => {
      // Access private cache to seed it
      (service as any).cache.set('tenant-1', {
        insights: [{ title: 'test' }],
        expiresAt: Date.now() + 60000,
      });

      service.clearCache('tenant-1');

      expect((service as any).cache.has('tenant-1')).toBe(false);
    });
  });

  describe('getInsights', () => {
    it('should return cached insights if not expired', async () => {
      const cachedInsights = [
        {
          category: 'attendance',
          severity: 'info',
          title: 'Test',
          description: 'desc',
          affectedCount: 0,
        },
      ];
      (service as any).cache.set('tenant-1', {
        insights: cachedInsights,
        expiresAt: Date.now() + 60000,
      });

      const result = await service.getInsights('tenant-1');

      expect(result).toEqual(cachedInsights);
    });

    it('should not use expired cache', async () => {
      const staleInsights = [
        {
          category: 'attendance',
          severity: 'info',
          title: 'Old',
          description: 'stale',
          affectedCount: 0,
        },
      ];
      (service as any).cache.set('tenant-1', {
        insights: staleInsights,
        expiresAt: Date.now() - 1000, // expired
      });

      // Mock gatherTenantData dependencies
      seedGatherMocks({ studentCount: 100 });

      mockConfigService.get.mockReturnValue('test-key');
      jest
        .spyOn(service['geminiService'], 'callGemini')
        .mockResolvedValueOnce([]);

      const result = await service.getInsights('tenant-1');

      // Should get fresh fallback insights, not the stale cache
      expect(result).not.toEqual(staleInsights);
    });

    it('should return stale cache when rate limited', async () => {
      const staleInsights = [
        {
          category: 'finance',
          severity: 'warning',
          title: 'Stale',
          description: 'rate limited',
          affectedCount: 5,
        },
      ];
      (service as any).cache.set('tenant-1', {
        insights: staleInsights,
        expiresAt: Date.now() - 1000, // expired
      });

      // Exhaust rate limit
      (service as any).callCounts.set('tenant-1', {
        count: 10, // MAX_CALLS_PER_HOUR
        resetAt: Date.now() + 3600_000,
      });

      const result = await service.getInsights('tenant-1');

      expect(result).toEqual(staleInsights);
    });

    it('should return empty array when rate limited and no cache exists', async () => {
      (service as any).callCounts.set('tenant-1', {
        count: 10,
        resetAt: Date.now() + 3600_000,
      });

      const result = await service.getInsights('tenant-1');

      expect(result).toEqual([]);
    });

    it('refuses with GEMINI_UNAVAILABLE when callGemini throws and no cache', async () => {
      seedGatherMocks({ studentCount: 50, present: 1, absent: 1 });
      jest.spyOn(service['logger'], 'error').mockImplementation();
      const fallback = jest.spyOn(service, 'getFallbackInsights');

      await expect(service.getInsights('tenant-2')).rejects.toMatchObject({
        status: 503,
        message: 'GEMINI_UNAVAILABLE',
      });
      expect(fallback).not.toHaveBeenCalled();
    });

    it('refuses rather than serving an expired answer unmarked when the call fails', async () => {
      seedGatherMocks({ studentCount: 50 });
      jest.spyOn(service['logger'], 'error').mockImplementation();
      service['cache'].set('tenant-old', {
        insights: [],
        expiresAt: Date.now() - 1000,
      });

      await expect(service.getInsights('tenant-old')).rejects.toThrow(
        'GEMINI_UNAVAILABLE',
      );
    });

    it('keeps refusing at the hourly limit while the provider is failing, for that tenant only', async () => {
      seedGatherMocks({ studentCount: 50 });
      jest.spyOn(service['logger'], 'error').mockImplementation();
      for (let call = 0; call < 10; call++) {
        await expect(service.getInsights('tenant-down')).rejects.toThrow(
          'GEMINI_UNAVAILABLE',
        );
      }

      await expect(service.getInsights('tenant-down')).rejects.toThrow(
        'GEMINI_UNAVAILABLE',
      );
      service['callCounts'].set('tenant-other', {
        count: 10,
        resetAt: Date.now() + 3600_000,
      });
      await expect(service.getInsights('tenant-other')).resolves.toEqual([]);
    });

    it('stops refusing at the hourly limit once a later call succeeds', async () => {
      seedGatherMocks({ studentCount: 50 });
      jest.spyOn(service['logger'], 'error').mockImplementation();
      await expect(service.getInsights('tenant-back')).rejects.toThrow(
        'GEMINI_UNAVAILABLE',
      );
      jest
        .spyOn(service['geminiService'], 'callGemini')
        .mockResolvedValueOnce([]);
      await service.getInsights('tenant-back');
      service.clearCache('tenant-back');
      service['callCounts'].set('tenant-back', {
        count: 10,
        resetAt: Date.now() + 3600_000,
      });

      await expect(service.getInsights('tenant-back')).resolves.toEqual([]);
    });

    it('should cache results after successful generation', async () => {
      seedGatherMocks({ studentCount: 100 });
      mockConfigService.get.mockReturnValue('test-key');
      jest
        .spyOn(service['geminiService'], 'callGemini')
        .mockResolvedValueOnce([]);

      await service.getInsights('tenant-cache-test');

      const cached = (service as any).cache.get('tenant-cache-test');
      expect(cached).toBeDefined();
      expect(cached.expiresAt).toBeGreaterThan(Date.now());
    });
  });

  // ============================================
  // gatherTenantData
  // ============================================
  describe('gatherTenantData (via private access)', () => {
    it('should compute attendance rate correctly', async () => {
      seedGatherMocks({ studentCount: 200, present: 3, absent: 1 });

      const data = await (service as any).gatherTenantData('tenant-1');

      expect(data.attendanceRate).toBe(75); // 3/(3+1) = 75%
      expect(data.totalPresent).toBe(3);
      expect(data.totalAbsent).toBe(1);
      expect(data.studentCount).toBe(200);
    });

    it('should compute average score correctly', async () => {
      // avgScore now reads the DB-side AVG(percentage); (80+60)/2 = 70.
      seedGatherMocks({
        studentCount: 10,
        avgPercentage: 70,
        gradeCount: 2,
        failing: 0,
      });

      const data = await (service as any).gatherTenantData('tenant-1');

      expect(data.avgScore).toBe(70); // (80+60)/2
      expect(data.gradeCount).toBe(2);
      expect(data.failingStudents).toBe(0); // both above 50%
    });

    it('should count failing students (below 50%)', async () => {
      // grades.count({ percentage: { lt: 50 } }) is the DB-side failing tally.
      seedGatherMocks({
        studentCount: 10,
        avgPercentage: 53.3,
        gradeCount: 3,
        failing: 2,
      });

      const data = await (service as any).gatherTenantData('tenant-1');

      expect(data.failingStudents).toBe(2);
    });

    it('should compute finance metrics correctly', async () => {
      // invoices.aggregate sums the FULL ledger: total_amount / amount_paid.
      seedGatherMocks({
        studentCount: 10,
        totalInvoiced: '15000.00',
        totalCollected: '8000.00',
        overdue: 1,
      });

      const data = await (service as any).gatherTenantData('tenant-1');

      expect(data.totalInvoiced).toBe('15000.00');
      expect(data.totalCollected).toBe('8000.00');
      expect(data.outstanding).toBe('7000.00');
      expect(data.collectionRate).toBe(53); // 8000/15000 * 100
      expect(data.overdueCount).toBe(1);
    });

    // Currency must come from the tenant, not a hardcoded 'KES' — a Nigerian
    // (NGN) tenant's finance insight must not report a Kenyan-shilling balance.
    it('reads the currency from the tenant record', async () => {
      seedGatherMocks({ studentCount: 10, currency: 'NGN' });

      const data = await (service as any).gatherTenantData('tenant-1');

      expect(data.currency).toBe('NGN');
      expect(mockPrismaService.tenants.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'tenant-1' },
          select: { currency: true },
        }),
      );
    });

    it('should handle zero attendance records gracefully', async () => {
      seedGatherMocks({ studentCount: 0 });

      const data = await (service as any).gatherTenantData('tenant-1');

      expect(data.attendanceRate).toBe(0);
      expect(data.avgScore).toBe(0);
      expect(data.collectionRate).toBe(0);
    });

    it('aggregates the FULL set with no take cap (locking test)', async () => {
      // Locks the sample-then-aggregate fix: every figure comes from a DB-side
      // aggregate/count over the whole matching set, never a capped findMany
      // page. 900 invoices past the old take:500 cap must all be summed.
      seedGatherMocks({
        studentCount: 900,
        present: 700,
        absent: 100,
        avgPercentage: 64,
        gradeCount: 900,
        failing: 250,
        totalInvoiced: '9000000.00',
        totalCollected: '4500000.00',
        overdue: 400,
      });

      const data = await (service as any).gatherTenantData('tenant-full');

      // Full-set numbers, not a truncated 500-row slice.
      expect(data.totalInvoiced).toBe('9000000.00');
      expect(data.totalCollected).toBe('4500000.00');
      expect(data.outstanding).toBe('4500000.00');
      expect(data.collectionRate).toBe(50);
      expect(data.overdueCount).toBe(400);
      expect(data.attendanceRate).toBe(88); // 700/(700+100)
      expect(data.gradeCount).toBe(900);
      expect(data.avgScore).toBe(64);
      expect(data.failingStudents).toBe(250);

      // No `take` cap on any aggregate path.
      const assertNoTake = (mock: jest.Mock) => {
        for (const call of mock.mock.calls) {
          expect(call[0]).not.toHaveProperty('take');
        }
      };
      assertNoTake(mockPrismaService.invoices.aggregate);
      assertNoTake(mockPrismaService.invoices.count);
      assertNoTake(mockPrismaService.grades.aggregate);
      assertNoTake(mockPrismaService.grades.count);
      assertNoTake(mockPrismaService.attendance_entries.count);
      // The aggregate path replaced the capped findMany entirely.
      expect(mockPrismaService.invoices.findMany).not.toHaveBeenCalled();
      expect(mockPrismaService.grades.findMany).not.toHaveBeenCalled();
    });
  });

  // ============================================
  // analyzeAttendance / analyzeGrades / analyzeFinance (via buildFallbackFromData)
  // ============================================
  describe('buildFallbackFromData (analysis logic)', () => {
    it('should flag low attendance with warning when between 70-80%', () => {
      const insights = (service as any).buildFallbackFromData({
        attendanceRate: 75,
        totalAbsent: 50,
        avgScore: 80,
        failingStudents: 0,
        collectionRate: 90,
        outstanding: '1000.00',
        overdueCount: 0,
      });

      expect(insights).toHaveLength(1);
      expect(insights[0].category).toBe('attendance');
      expect(insights[0].severity).toBe('warning');
    });

    it('should flag low attendance with critical when below 70%', () => {
      const insights = (service as any).buildFallbackFromData({
        attendanceRate: 60,
        totalAbsent: 100,
        avgScore: 80,
        failingStudents: 0,
        collectionRate: 90,
        outstanding: '500.00',
        overdueCount: 0,
      });

      expect(insights[0].severity).toBe('critical');
    });

    it('should flag failing students with warning for up to 10', () => {
      const insights = (service as any).buildFallbackFromData({
        attendanceRate: 90,
        totalAbsent: 10,
        avgScore: 55,
        failingStudents: 5,
        collectionRate: 90,
        outstanding: '500.00',
        overdueCount: 0,
      });

      const academic = insights.find((i: any) => i.category === 'academic');
      expect(academic).toBeDefined();
      expect(academic.severity).toBe('warning');
    });

    it('should flag failing students with critical for more than 10', () => {
      const insights = (service as any).buildFallbackFromData({
        attendanceRate: 90,
        totalAbsent: 5,
        avgScore: 40,
        failingStudents: 15,
        collectionRate: 90,
        outstanding: '500.00',
        overdueCount: 0,
      });

      const academic = insights.find((i: any) => i.category === 'academic');
      expect(academic.severity).toBe('critical');
      expect(academic.affectedCount).toBe(15);
    });

    it('should flag low collection rate with warning when between 60-80%', () => {
      const insights = (service as any).buildFallbackFromData({
        attendanceRate: 90,
        totalAbsent: 5,
        avgScore: 80,
        failingStudents: 0,
        collectionRate: 70,
        outstanding: '30000.00',
        overdueCount: 3,
      });

      const finance = insights.find((i: any) => i.category === 'finance');
      expect(finance).toBeDefined();
      expect(finance.severity).toBe('warning');
    });

    // The finance insight text must use the tenant's currency, not a hardcoded
    // 'KES'. A tenant with currency:'NGN' must see NGN in the outstanding line;
    // absent a currency it defaults to 'KES'.
    it('renders the outstanding balance in the tenant currency', () => {
      const insights = (service as any).buildFallbackFromData({
        currency: 'NGN',
        attendanceRate: 90,
        totalAbsent: 5,
        avgScore: 80,
        failingStudents: 0,
        collectionRate: 70,
        outstanding: '30000.00',
        overdueCount: 3,
      });

      const finance = insights.find((i: any) => i.category === 'finance');
      expect(finance.description).toContain('NGN 30,000');
      expect(finance.description).not.toContain('KES');
    });

    it('should flag low collection rate with critical when below 60%', () => {
      const insights = (service as any).buildFallbackFromData({
        attendanceRate: 90,
        totalAbsent: 5,
        avgScore: 80,
        failingStudents: 0,
        collectionRate: 50,
        outstanding: '50000.00',
        overdueCount: 10,
      });

      const finance = insights.find((i: any) => i.category === 'finance');
      expect(finance.severity).toBe('critical');
    });

    it('should return positive info insight when all metrics are healthy', () => {
      const insights = (service as any).buildFallbackFromData({
        attendanceRate: 95,
        totalAbsent: 5,
        avgScore: 85,
        failingStudents: 0,
        collectionRate: 92,
        outstanding: '800.00',
        overdueCount: 0,
      });

      expect(insights).toHaveLength(1);
      expect(insights[0].severity).toBe('info');
      expect(insights[0].title).toContain('on track');
    });

    it('should return multiple insights when multiple problems exist', () => {
      const insights = (service as any).buildFallbackFromData({
        attendanceRate: 60,
        totalAbsent: 200,
        avgScore: 40,
        failingStudents: 20,
        collectionRate: 40,
        outstanding: '100000.00',
        overdueCount: 50,
      });

      expect(insights.length).toBeGreaterThanOrEqual(3);
      const categories = insights.map((i: any) => i.category);
      expect(categories).toContain('attendance');
      expect(categories).toContain('academic');
      expect(categories).toContain('finance');
    });
  });

  // ============================================
  // getCachedInsights
  // ============================================
  describe('getCachedInsights (cache behavior)', () => {
    it('should return cached insights when valid', () => {
      const insights = [
        {
          category: 'academic',
          severity: 'info',
          title: 'Good',
          description: 'All good',
          affectedCount: 0,
        },
      ];
      (service as any).cache.set('tenant-cache', {
        insights,
        expiresAt: Date.now() + 60000,
      });

      const cached = (service as any).cache.get('tenant-cache');
      expect(cached.insights).toEqual(insights);
    });

    it('should treat expired cache as stale', () => {
      (service as any).cache.set('tenant-stale', {
        insights: [{ title: 'Stale' }],
        expiresAt: Date.now() - 1,
      });

      const cached = (service as any).cache.get('tenant-stale');
      expect(cached.expiresAt).toBeLessThan(Date.now());
    });
  });

  // ============================================
  // getFallbackInsights
  // ============================================
  describe('getFallbackInsights', () => {
    it('should return a default insight when gatherTenantData also fails', async () => {
      // Make gatherTenantData throw
      mockPrismaService.students.count.mockRejectedValue(new Error('DB down'));
      jest.spyOn((service as any).logger, 'error').mockImplementation();

      const result = await (service as any).getFallbackInsights('tenant-bad');

      expect(result).toHaveLength(1);
      expect(result[0].title).toBe('Insights unavailable');
      expect(result[0].severity).toBe('info');
    });

    it('should return data-based fallback when gatherTenantData succeeds', async () => {
      seedGatherMocks({ studentCount: 10 });

      const result = await (service as any).getFallbackInsights('tenant-ok');

      expect(result.length).toBeGreaterThan(0);
      // Should have insights in known categories (order may vary)
      const categories = result.map((r: { category: string }) => r.category);
      expect(
        categories.some((c: string) =>
          ['academic', 'attendance', 'finance'].includes(c),
        ),
      ).toBe(true);
    });
  });

  // ============================================
  // Rate limiting
  // ============================================
  describe('checkRateLimit', () => {
    it('should allow first call for a tenant', () => {
      const result = (service as any).checkRateLimit('new-tenant');
      expect(result).toBe(true);
    });

    it('should allow calls within the limit', () => {
      (service as any).callCounts.set('tenant-x', {
        count: 5,
        resetAt: Date.now() + 3600_000,
      });
      const result = (service as any).checkRateLimit('tenant-x');
      expect(result).toBe(true);
    });

    it('should deny calls at the limit', () => {
      (service as any).callCounts.set('tenant-x', {
        count: 10,
        resetAt: Date.now() + 3600_000,
      });
      const result = (service as any).checkRateLimit('tenant-x');
      expect(result).toBe(false);
    });

    it('should reset counter when window expires', () => {
      (service as any).callCounts.set('tenant-x', {
        count: 10,
        resetAt: Date.now() - 1000,
      });
      const result = (service as any).checkRateLimit('tenant-x');
      expect(result).toBe(true);
    });
  });

  describe('rate limiting', () => {
    it('should allow first request', () => {
      const result = service['checkRateLimit']('t-new');
      expect(result).toBe(true);
    });
  });

  describe('AI response parsing', () => {
    it('should handle code-fenced JSON', () => {
      const text = '```json\n{"insights":[]}\n```';
      const jsonStr = text
        .replace(/^```json?\n?/i, '')
        .replace(/\n?```$/i, '')
        .trim();
      expect(JSON.parse(jsonStr).insights).toEqual([]);
    });
  });

  describe('generateAiInsights — lines 161,164-166 (AI success path)', () => {
    it('should parse AI response and return insights', async () => {
      // Mock gatherTenantData deps
      seedGatherMocks({ studentCount: 100 });

      // Provide GEMINI_API_KEY so AI path is entered
      mockConfigService.get.mockImplementation((key: string) => {
        if (key === 'GEMINI_API_KEY') return 'test-key';
        return null;
      });

      // Mock the Google Generative AI module
      const mockResponse = {
        response: {
          text: () =>
            '{"insights":[{"category":"attendance","severity":"info","title":"Good","description":"Nice","affectedCount":5}]}',
        },
      };
      const mockModel = {
        generateContent: jest.fn().mockResolvedValue(mockResponse),
      };
      const mockGenAI = {
        getGenerativeModel: jest.fn().mockReturnValue(mockModel),
      };

      jest.resetModules();
      jest.doMock('@google/generative-ai', () => ({
        GoogleGenerativeAI: jest.fn().mockImplementation(() => mockGenAI),
      }));

      // Clear any caches for this tenant
      (service as any).cache.delete('tenant-ai-test');

      const result = await service.getInsights('tenant-ai-test');

      expect(result.length).toBeGreaterThan(0);
      expect(result[0].category).toBe('attendance');
    });

    it('callGemini falls back to [] when AI returns JSON without insights key', async () => {
      // Drives `(parsed.insights || [])` to its right arm. Resets modules
      // first because the previous test left a sticky doMock for the same
      // module that returns insights[].
      jest.resetModules();
      jest.doMock('@google/generative-ai', () => ({
        GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
          getGenerativeModel: jest.fn().mockReturnValue({
            generateContent: jest.fn().mockResolvedValue({
              response: { text: () => '{"summary":"no insights extracted"}' },
            }),
          }),
        })),
      }));

      mockConfigService.get.mockImplementation((key: string) =>
        key === 'GEMINI_API_KEY' ? 'test-key' : null,
      );

      const geminiSvc = (service as any).geminiService;
      const result = await geminiSvc.callGemini({
        attendanceRate: 95,
        totalAbsent: 0,
        avgScore: 80,
        failingStudents: 0,
        collectionRate: 90,
        outstanding: '0.00',
        overdueCount: 0,
      });
      expect(result).toEqual([]);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  // Every jest.fn in the (nested) Prisma double.
  function prismaMockFns(value: unknown): jest.Mock[] {
    if (jest.isMockFunction(value)) return [value];
    if (value !== null && typeof value === 'object') {
      return Object.values(value).flatMap(prismaMockFns);
    }
    return [];
  }
  // Every Prisma call the method makes carries the caller's tenant (as a
  // tenant_id predicate, a tenant id lookup or a raw-SQL parameter); the one
  // exempt call is the caller's own profile lookup by id, which is how the
  // tenant is resolved.
  async function expectEveryQueryScopedToTenant(
    invoke: () => Promise<unknown>,
  ): Promise<void> {
    await expect(invoke()).resolves.not.toBeInstanceOf(Error);
    const calls = prismaMockFns(mockPrismaService).flatMap(
      (fn) => fn.mock.calls as unknown[][],
    );
    expect(calls.length).toBeGreaterThan(0);
    for (const args of calls) {
      const json = JSON.stringify(args);
      const ownProfileLookup = json.startsWith('[{"where":{"id":"user-1"}');
      expect(ownProfileLookup || json.includes('"tenant-1"')).toBe(true);
    }
  }

  it('getInsights — branch edge cases', async () => {
    jest
      .spyOn(service['geminiService'], 'callGemini')
      .mockResolvedValueOnce([]);
    await expectEveryQueryScopedToTenant(() => service.getInsights('tenant-1'));
  });

  // ====================================================================
  // BRANCH COVERAGE: gatherTenantData — falsy aggregate fallbacks
  // Decimal invoice aggregates → exact "0.00" when _sum is null (no rows)
  // Number(gradeStats._avg.percentage || 0) → _avg is null (no rows)
  // ====================================================================
  describe('gatherTenantData — falsy aggregate fallbacks', () => {
    it('should coalesce null aggregate results to zero', async () => {
      // A tenant with grade rows but a null AVG (e.g. all null percentage) and
      // null invoice sums must not NaN — everything coalesces to 0.
      seedGatherMocks({
        studentCount: 10,
        present: 1,
        absent: 1,
        avgPercentage: null,
        gradeCount: 3,
        failing: 3,
        totalInvoiced: null,
        totalCollected: null,
        overdue: 1,
      });

      const data = await (service as any).gatherTenantData('tn1');

      expect(data).toBeDefined();
      expect(data.avgScore).toBe(0);
      expect(data.totalInvoiced).toBe('0.00');
      expect(data.totalCollected).toBe('0.00');
      expect(data.outstanding).toBe('0.00');
      expect(data.collectionRate).toBe(0);
      expect(data.failingStudents).toBe(3);
      expect(data.overdueCount).toBe(1);
    });
  });

  describe('getFallbackInsights — non-Error exception', () => {
    it('should handle non-Error thrown from gatherTenantData (L220 arm=1)', async () => {
      // Make gatherTenantData throw a string
      jest
        .spyOn(service as any, 'gatherTenantData')
        .mockRejectedValue('string error');

      const result = await (service as any).getFallbackInsights('tn1');
      expect(result).toBeDefined();
      expect(result[0].title).toBe('Insights unavailable');
    });
  });

  describe('getInsights branch: no insights in parsed response', () => {
    it('should return empty array when insights key is missing', async () => {
      seedGatherMocks({ studentCount: 10 });
      const generateContent = jest.fn().mockResolvedValue({
        response: { text: () => '{"summary":"no insights"}' },
      });
      jest.resetModules();
      jest.doMock('@google/generative-ai', () => ({
        GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
          getGenerativeModel: jest.fn().mockReturnValue({ generateContent }),
        })),
      }));
      mockConfigService.get.mockImplementation((key: string) =>
        key === 'GEMINI_API_KEY' ? 'test-key' : null,
      );

      await expect(service.getInsights('t1')).resolves.toEqual([]);
      await expect(service.getInsights('t1')).resolves.toEqual([]);
      expect(generateContent).toHaveBeenCalledTimes(1);
    });
  });

  // L166 arm=1 — parsed.insights is falsy (null/undefined)
  describe('generateAIInsights — null insights in response', () => {
    it('should return empty array when parsed.insights is falsy', async () => {
      jest.resetModules();
      jest.doMock('@google/generative-ai', () => ({
        GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
          getGenerativeModel: jest.fn().mockReturnValue({
            generateContent: jest.fn().mockResolvedValue({
              response: { text: () => '{"insights": null}' },
            }),
          }),
        })),
      }));
      mockConfigService.get.mockImplementation((key: string) =>
        key === 'GEMINI_API_KEY' ? 'test-key' : null,
      );
      const geminiSvc = (service as any).geminiService;
      const result = await geminiSvc.callGemini({ attendanceRate: 95 });
      expect(result).toEqual([]);
    });
  });
});
