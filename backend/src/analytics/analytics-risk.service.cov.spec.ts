import { AnalyticsRiskService } from './analytics-risk.service';

jest.mock('./analytics-access-scope.helper', () => ({
  assertAnalyticsStudentAccess: jest.fn(
    async (_prisma: unknown, _ctx: unknown, studentId: string) => {
      if (studentId === 'missing') return null;
      return { id: studentId, first_name: 'Ada', last_name: 'Lovelace' };
    },
  ),
}));

const context = {
  tenantId: 'tenant-ctx',
  userId: 'user-1',
  authorizedRoleRows: [],
  organizationScope: { tenantWide: true, organizationIds: [] },
};

describe('AnalyticsRiskService context path', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    attendance: { count: jest.fn().mockResolvedValue(0) },
    grades: {
      aggregate: jest
        .fn()
        .mockResolvedValue({ _avg: { percentage: null }, _count: { _all: 2 } }),
    },
  };
  const service = new AnalyticsRiskService(prisma as never);

  it('uses the context tenant and a null grade average as zero', async () => {
    const score = await service.calculate('user-1', 'stu-1', context as never);
    expect(score.student_name).toBe('Ada Lovelace');
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(score.risk_score).toBeGreaterThan(0);
  });

  it('returns empty when access denies the student', async () => {
    const score = await service.calculate(
      'user-1',
      'missing',
      context as never,
    );
    expect(score.risk_score).toBe(0);
    expect(score.factors).toEqual([]);
  });

  it('bulk-scores each distinct id the access check returns', async () => {
    const out = await service.calculateBulk(
      'user-1',
      ['stu-1', 'stu-1', 'stu-2'],
      context as never,
    );
    expect(out.map((row) => row.student_id)).toEqual(['stu-1', 'stu-2']);
  });
});
