import { Test, TestingModule } from '@nestjs/testing';
import { AdvancedEngagementService } from './advanced-engagement.service';
import { AT_RISK_SCAN_PAGE_SIZE } from './advanced-engagement-risk.helper';
import { PrismaService } from '../prisma/prisma.service';
import { findForbiddenFields } from './lms-analytics-recognition.helper';

describe('AdvancedEngagementService', () => {
  let service: AdvancedEngagementService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    students: { findMany: jest.fn() },
    grades: { groupBy: jest.fn(), aggregate: jest.fn() },
    attendance_entries: {
      findMany: jest.fn().mockResolvedValue([]),
      groupBy: jest.fn(),
      count: jest.fn(),
    },
  };

  const makeStudent = (i: number) => ({
    id: `s${String(i).padStart(4, '0')}`,
    admission_number: `ADM${i}`,
    profiles: { full_name: `Student ${i}` },
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPrisma.grades.groupBy.mockResolvedValue([]);
    mockPrisma.attendance_entries.groupBy.mockResolvedValue([]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdvancedEngagementService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<AdvancedEngagementService>(AdvancedEngagementService);
  });

  describe('getStudentsAtRisk', () => {
    it('returns [] and reads no students when the caller has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);

      const result = await service.getStudentsAtRisk('user-1');

      expect(result).toEqual([]);
      expect(mockPrisma.students.findMany).not.toHaveBeenCalled();
    });

    it('flags an at-risk student who sits PAST the first page of the population', async () => {
      // Regression: the endpoint used to read one arbitrary `take: 100` page,
      // so in a school with more students than the cap a 40%-attendance
      // student was silently never scored.
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const page1 = Array.from({ length: AT_RISK_SCAN_PAGE_SIZE }, (_, i) =>
        makeStudent(i),
      );
      const straggler = makeStudent(9999);
      mockPrisma.students.findMany
        .mockResolvedValueOnce(page1)
        .mockResolvedValueOnce([straggler]);
      mockPrisma.attendance_entries.groupBy
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          { student_id: straggler.id, status: 'present', _count: { _all: 4 } },
          { student_id: straggler.id, status: 'absent', _count: { _all: 6 } },
        ]);

      const result = await service.getStudentsAtRisk('user-1');

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(straggler.id);
      expect(result[0].name).toBe('Student 9999');
      expect(result[0].attendanceRate).toBe(40);
      expect(result[0].riskScore).toBe(40);
      // Truncation disclosure so a UI cannot present a partial list as whole.
      expect(result[0].totalAtRisk).toBe(1);
      expect(result[0].limit).toBe(100);
    });

    it('scopes the student scan by tenant and orders it deterministically', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-9',
      });
      mockPrisma.students.findMany.mockResolvedValueOnce([makeStudent(1)]);

      await service.getStudentsAtRisk('user-1');

      const args = mockPrisma.students.findMany.mock.calls[0][0];
      expect(args.where).toEqual({
        tenant_id: 'tenant-9',
        deleted_at: null,
        current_status: 'active',
      });
      expect(args.orderBy).toEqual({ id: 'asc' });
      expect(args.take).toBe(AT_RISK_SCAN_PAGE_SIZE);
      expect(mockPrisma.grades.groupBy.mock.calls[0][0].where.tenant_id).toBe(
        'tenant-9',
      );
      expect(
        mockPrisma.attendance_entries.groupBy.mock.calls[0][0].where.tenant_id,
      ).toBe('tenant-9');
    });

    it('ranks the returned rows worst-first', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const students = [makeStudent(1), makeStudent(2)];
      mockPrisma.students.findMany.mockResolvedValueOnce(students);
      mockPrisma.grades.groupBy.mockResolvedValueOnce([
        { student_id: students[0].id, _avg: { percentage: 55 } },
        { student_id: students[1].id, _avg: { percentage: 20 } },
      ]);
      mockPrisma.attendance_entries.groupBy.mockResolvedValueOnce([
        { student_id: students[0].id, status: 'present', _count: { _all: 8 } },
        { student_id: students[0].id, status: 'absent', _count: { _all: 2 } },
        { student_id: students[1].id, status: 'absent', _count: { _all: 5 } },
      ]);

      const result = await service.getStudentsAtRisk('user-1');

      expect(result.map((r) => r.id)).toEqual([students[1].id, students[0].id]);
      expect(result[0].riskLevel).toBe('high');
      expect(result[0].totalAtRisk).toBe(2);
    });
  });

  describe('getStudentEngagement', () => {
    const zeroResult = {
      attendance: {
        score: null,
        change: null,
        trend: null,
        description: 'No attendance data available',
      },
      submissions: {
        score: null,
        change: null,
        trend: null,
        description: 'No graded-work data available',
      },
      participation: {
        score: null,
        change: null,
        trend: null,
        description: 'Participation data is unavailable',
      },
    };

    it('returns unavailable metrics when the caller has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      const result = await service.getStudentEngagement('user-1');

      expect(result).toEqual(zeroResult);
      expect(mockPrisma.attendance_entries.count).not.toHaveBeenCalled();
    });

    it('returns unavailable metrics when the tenant has no active students', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.students.findMany.mockResolvedValue([]);

      const result = await service.getStudentEngagement('user-1');

      expect(result).toEqual(zeroResult);
      expect(mockPrisma.attendance_entries.count).not.toHaveBeenCalled();
    });

    it('aggregates over the FULL active population, not a page of student ids', async () => {
      // Regression: the aggregates used to be gated by `student_id: { in: ids }`
      // built from an arbitrary `take: 500` page, so a 900-student school
      // computed engagement from ~500 students. The population is now selected
      // DB-side by relation filter and the id read is a bounded existence probe.
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.students.findMany.mockResolvedValue([{ id: 's1' }]);
      mockPrisma.attendance_entries.count
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(4);
      mockPrisma.grades.aggregate.mockResolvedValue({
        _avg: { percentage: 85 },
        _count: { _all: 2 },
      });

      const result = await service.getStudentEngagement('user-1');

      const probeArgs = mockPrisma.students.findMany.mock.calls[0][0];
      expect(probeArgs.take).toBe(1);

      const presentWhere = mockPrisma.attendance_entries.count.mock.calls[0][0]
        .where as Record<string, unknown>;
      expect(presentWhere).not.toHaveProperty('student_id');
      expect(presentWhere.tenant_id).toBe('tenant-1');
      expect(presentWhere.status).toBe('present');
      expect(presentWhere.students).toEqual({
        current_status: 'active',
        deleted_at: null,
      });

      const totalWhere = mockPrisma.attendance_entries.count.mock.calls[1][0]
        .where as Record<string, unknown>;
      expect(totalWhere).not.toHaveProperty('student_id');
      expect(totalWhere).not.toHaveProperty('status');

      const gradeWhere = mockPrisma.grades.aggregate.mock.calls[0][0]
        .where as Record<string, unknown>;
      expect(gradeWhere).not.toHaveProperty('student_id');
      expect(gradeWhere.tenant_id).toBe('tenant-1');
      expect(gradeWhere.deleted_at).toBeNull();
      expect(gradeWhere.students).toEqual({
        current_status: 'active',
        deleted_at: null,
      });

      expect(result.attendance.score).toBe(75);
      expect(result.attendance.description).toBe(
        'Present in 3/4 attendance entries',
      );
      expect(result.submissions.score).toBe(85);
      expect(result.participation.score).toBeNull();
      expect(mockPrisma.grades.aggregate.mock.calls[0][0]._avg).toEqual({
        percentage: true,
      });
    });

    it('does not invent a trend and handles a Decimal percentage string', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.students.findMany.mockResolvedValue([{ id: 's1' }]);
      mockPrisma.attendance_entries.count
        .mockResolvedValueOnce(9)
        .mockResolvedValueOnce(10);
      // @db.Decimal serialises to a STRING — it must be Number()d before math.
      mockPrisma.grades.aggregate.mockResolvedValue({
        _avg: { percentage: '72.4' },
        _count: { _all: 3 },
      });

      const result = await service.getStudentEngagement('user-1');

      expect(result.attendance.score).toBe(90);
      expect(result.attendance.trend).toBeNull();
      expect(result.attendance.change).toBeNull();
      expect(result.submissions.score).toBe(72);
      expect(result.submissions.description).toBe('3 graded records (avg 72%)');
    });

    it('returns unavailable scores when no attendance or graded work exists', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.students.findMany.mockResolvedValue([{ id: 's1' }]);
      mockPrisma.attendance_entries.count.mockResolvedValue(0);
      mockPrisma.grades.aggregate.mockResolvedValue({
        _avg: { percentage: null },
        _count: { _all: 0 },
      });

      const result = await service.getStudentEngagement('user-1');

      expect(result.attendance.score).toBeNull();
      expect(result.attendance.trend).toBeNull();
      expect(result.submissions.score).toBeNull();
    });

    it('tolerates a null students read from the probe', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrisma.students.findMany.mockResolvedValue(null);

      const result = await service.getStudentEngagement('user-1');

      expect(result).toEqual(zeroResult);
    });
  });
});

/**
 * Feature 63 D3 anchor (FR-002, US-63.1): the engagement output is a set of
 * raw, labelled measures. A class where learner A posted 120 messages and
 * learner B posted 3 must not turn into a quality score, rank, percentile or
 * sentiment value: the service never reads message volume or content, and no
 * such field exists in its output (absent, not zero).
 */
it('BP-BLUEPRINT-0669-001 BP-BLUEPRINT-0669-AC-001: Participation indicators never become a quality judgment', async () => {
  const messageCounts = new Map([
    ['learner-a', 120],
    ['learner-b', 3],
  ]);
  const prisma = {
    profiles: { findUnique: jest.fn() },
    students: {
      findMany: jest.fn().mockResolvedValue([{ id: 'learner-a' }]),
    },
    attendance_entries: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValueOnce(8).mockResolvedValueOnce(10),
    },
    grades: {
      aggregate: jest.fn().mockResolvedValue({
        _avg: { percentage: '64.5' },
        _count: { _all: 6 },
      }),
    },
    // Message volume is available in the domain but must never feed the output.
    messages: {
      count: jest.fn(async () => messageCounts.get('learner-a')),
      findMany: jest.fn(),
      groupBy: jest.fn(),
      aggregate: jest.fn(),
    },
  };
  const service = new AdvancedEngagementService(prisma as never);

  const result = await service.getStudentEngagement('teacher-1', {
    tenantId: 'tenant-1',
    organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
  } as never);

  // No quality, rank, percentile, sentiment or risk-level key, at any depth.
  expect(findForbiddenFields(result)).toEqual([]);
  const keys = JSON.stringify(result).toLowerCase();
  for (const word of ['quality', 'rank', 'percentile', 'sentiment']) {
    expect(keys).not.toContain(word);
  }
  // Only the three labelled measures, each with a description; no headline judgment.
  expect(Object.keys(result).sort()).toEqual([
    'attendance',
    'participation',
    'submissions',
  ]);
  for (const measure of Object.values(result)) {
    expect(Object.keys(measure).sort()).toEqual([
      'change',
      'description',
      'score',
      'trend',
    ]);
  }
  // Participation has no defensible denominator: absent (null), not a score from volume.
  expect(result.participation.score).toBeNull();
  expect(result.participation.description).toBe(
    'Participation data is unavailable',
  );
  // Message quantity and content were never read.
  expect(prisma.messages.count).not.toHaveBeenCalled();
  expect(prisma.messages.findMany).not.toHaveBeenCalled();
  expect(prisma.messages.groupBy).not.toHaveBeenCalled();
  expect(prisma.messages.aggregate).not.toHaveBeenCalled();
  // The read stayed tenant- and school-scoped.
  expect(prisma.students.findMany.mock.calls[0][0].where).toMatchObject({
    tenant_id: 'tenant-1',
    organization_id: { in: ['school-a'] },
  });
  expect(result.attendance.score).toBe(80);
  expect(result.submissions.score).toBe(65);
});
