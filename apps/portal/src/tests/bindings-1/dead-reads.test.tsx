/** Calls found by this round that had no published operation behind them. */
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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
vi.mock('@/hooks/useFeatureFlag', () => ({ useFeatureFlag: vi.fn() }));

import {
  useCompetencyAccommodations,
  useCompetencyRuleVersion,
} from '@/hooks/useTvet/competencyAttempts';
import {
  fetchRiskDashboardStats,
  fetchStudentRiskScores,
} from '@/lib/api/analytics/risk-and-advanced';
import {
  checkAirtelConfigured,
  checkMtnConfigured,
} from '@/lib/api/communication/integrations-and-workflows';
import { runCustomReport } from '@/lib/api/platform/directory-and-reports';
import { updateCourseGrade } from '@/lib/api/tertiary';
import { generateTranscript } from '@/lib/pdf/pdf-generator/academic';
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
  it.each([
    ['rule version', () => useCompetencyRuleVersion('school-1', 'rule-1')],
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

  it.each([
    [
      'PB-04 risk score list is not an empty list',
      () => fetchStudentRiskScores({ classId: 'class-1' }),
    ],
    ['PB-04 risk totals are not zeros', () => fetchRiskDashboardStats()],
    ['PB-14 Airtel configuration is unknown', () => checkAirtelConfigured()],
    ['PB-14 MTN configuration is unknown', () => checkMtnConfigured()],
    ['PB-06 custom report run returns no result set', () => runCustomReport('report-1', {})],
    [
      'PB-08 course grade write is refused',
      () => updateCourseGrade('registration-1', { marks: 1 }),
    ],
    ['PB-09 transcript PDF is not built in the browser', () => generateTranscript('learner-1')],
  ])('%s: rejects as not available and sends nothing', async (_name, operation) => {
    await expect(operation()).rejects.toThrow(/not available/i);
    expectNoTransport();
  });
});
