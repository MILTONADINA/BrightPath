/** Calls found by this round that had no published operation behind them. */
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, type UseQueryResult } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  request: vi.fn(),
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/hooks/useFeatureFlag', () => ({ useFeatureFlag: vi.fn() }));

import {
  useCompetencyAccommodations,
  useCompetencyRuleVersion,
} from '@/hooks/useTvet/competencyAttempts';
import {
  fetchRiskDashboardStats,
  fetchStudentRiskScores,
} from '@/lib/api/analytics/risk-and-advanced';
import { runCustomReport } from '@/lib/api/platform/directory-and-reports';
import { updateCourseGrade } from '@/lib/api/tertiary';
import { competencyReadUnavailable } from '@/pages/tvet/competency-attempts/competency-contract';

const clients: QueryClient[] = [];
function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  return createElement(QueryClientProvider, { client }, children);
}

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockResolvedValue({ data: { data: [], is_active: true } });
  api.post.mockResolvedValue({ data: { rows: [] } });
  api.patch.mockResolvedValue({ data: {} });
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
});

function expectNoTransport() {
  for (const spy of Object.values(api)) expect(spy).not.toHaveBeenCalled();
}

describe('reads and writes with no published operation refuse without transport', () => {
  it.each<[string, () => UseQueryResult<unknown, Error>]>([
    ['accommodations', () => useCompetencyAccommodations('school-1', 'learner-1', 'version-1')],
  ])(
    'PB-02 %s is not available, classified as unavailable, and not requested',
    async (_name, hook) => {
      const { result } = renderHook(hook, { wrapper });
      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.data).toBeUndefined();
      expect(result.current.error?.message).toMatch(/not available/i);
      expect(competencyReadUnavailable(result.current.error)).toBe(true);
      await result.current.refetch();
      expectNoTransport();
    }
  );

  it('PB-02 a refused rule version stays unknown and is classified as unavailable', async () => {
    api.get.mockRejectedValue(Object.assign(new Error('Not found'), { response: { status: 404 } }));
    const { result } = renderHook(() => useCompetencyRuleVersion('school-1', 'rule-1'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(competencyReadUnavailable(result.current.error)).toBe(true);
    expect(api.get).toHaveBeenCalledExactlyOnceWith('/tvet/competency-rule-versions/rule-1', {
      params: { organization_id: 'school-1' },
    });
  });

  it.each([
    [
      'PB-04 risk score list is not an empty list',
      () => fetchStudentRiskScores({ classId: 'class-1' }),
    ],
    ['PB-04 risk totals are not zeros', () => fetchRiskDashboardStats()],
    ['PB-06 custom report run returns no result set', () => runCustomReport('report-1', {})],
    [
      'PB-08 course grade write is refused',
      () => updateCourseGrade('registration-1', { marks: 1, grade: 'A', grade_points: 4 }),
    ],
  ])('%s: rejects as not available and sends nothing', async (_name, operation) => {
    await expect(operation()).rejects.toThrow(/not available/i);
    expectNoTransport();
  });
});
