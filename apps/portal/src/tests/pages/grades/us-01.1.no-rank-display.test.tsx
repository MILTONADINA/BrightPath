/**
 * US-01.1 / FR-001 (BP-BLUEPRINT-0183-AC-001): no rank, class position or
 * top-performer ordering is displayed by the legacy grade surfaces, because
 * ranking has no separate accepted operation. Even when a (legacy or hostile)
 * payload still carries `rank` / `position`, the portal renders none of it.
 *
 * The backend counterpart (backend/src/grades/fr-001.legacy-rank-absence.spec.ts)
 * proves the API output with `findForbiddenGradeKeys`. That helper imports
 * backend Prisma types, so this portal test checks the rendered text instead.
 */
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const statsWithRank = {
  totalAssessments: 4,
  averagePercentage: 72.5,
  passRate: 75,
  trend: 'stable',
  trendPercentage: 0,
  subjectStats: [],
  recentAssessments: [],
  classComparison: {
    studentAverage: 72.5,
    classAverage: 65.25,
    position: 3,
    totalStudents: 40,
  },
};

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useStudentStats', () => ({
  useStudentStats: () => ({ data: statsWithRank, isLoading: false, error: null, refetch: vi.fn() }),
}));

vi.mock('@/lib/api/parent', () => ({
  fetchStudentSubjectPerformance: vi.fn().mockResolvedValue([
    { subject: 'Mathematics', term1: 70, term2: 75, term3: null, average: 72.5, grade: 'B', position: 2 },
  ]),
}));

vi.mock('@/types/analytics', () => ({}));

import { StudentRankingCard } from '@/components/analytics/StudentRankingCard';
import { StudentStatsCard } from '@/components/grades/StudentStatsCard';
import { StudentProgress } from '@/components/parents/StudentProgress';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>,
  );
};

/** Visible words that would present a rank/position to a reader. */
const RANK_TEXT = /rank|position|top performer|#\d|\d+\s*\/\s*40\b/i;

describe('US-01.1 no rank or class position is displayed', () => {
  it('StudentRankingCard renders nothing even when given rankings', () => {
    const { container } = wrap(
      <StudentRankingCard
        rankings={[
          { id: '1', name: 'Alice Osei', rank: 1, score: 95.5, avatarUrl: '' },
          { id: '2', name: 'Bob Kamau', rank: 2, score: 90.2, avatarUrl: '' },
        ] as never}
      />,
    );
    expect(container.textContent).toBe('');
    expect(container.textContent).not.toMatch(/Alice Osei|Top Performers/);
  });

  it('StudentStatsCard shows the class average but no class position', () => {
    const { container } = wrap(<StudentStatsCard studentId="s1" showComparison />);
    const text = container.textContent ?? '';
    expect(text).toContain('Class Average');
    expect(text).toContain('65.3%');
    expect(text).not.toMatch(RANK_TEXT);
    expect(text).not.toContain('3/40');
  });

  it('StudentProgress shows no class position card and no Position column', async () => {
    const { container, findByText } = wrap(<StudentProgress studentId="s1" />);
    await findByText('Mathematics');
    const text = container.textContent ?? '';
    expect(text).not.toMatch(RANK_TEXT);
    expect(text).not.toContain('Class Position');
    const headers = Array.from(container.querySelectorAll('th')).map((th) => th.textContent?.trim());
    expect(headers).not.toContain('Position');
  });
});
