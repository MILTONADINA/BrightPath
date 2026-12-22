import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), request: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/hooks/useFeatureFlag', () => ({ useFeatureFlag: vi.fn() }));

import { usePlatformPerformance } from '@/hooks/usePlatformPerformance';
import { useCompetencyAttempts } from '@/hooks/useTvet/competencyAttempts';
import { useCompetencyAwardDecisions } from '@/hooks/useTvet/competencyAwards';
import { fetchStudentRiskScore } from '@/lib/api/analytics/risk-and-advanced';
import { createBulkNotificationRecords } from '@/lib/api/communication/integrations-and-workflows';
import { saveCustomReport } from '@/lib/api/platform/directory-and-reports';
import { logLoginAttempt } from '@/lib/api/sessions/mfa-and-devices';
import { registerStudentForCourse, generateTranscript } from '@/lib/api/tertiary';
import { generateReportCard, generateTimetable } from '@/lib/pdf/pdf-generator/academic';
import { validateOptionGroupSelections } from '@/lib/subjects';
import { featureFlags } from '@/lib/featureFlags';

const clients: QueryClient[] = [];
function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  return createElement(QueryClientProvider, { client }, children);
}

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockResolvedValue({ data: null });
  api.post.mockResolvedValue({ data: [] });
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
});

function expectNoTransport() {
  expect(api.get).not.toHaveBeenCalled();
  expect(api.post).not.toHaveBeenCalled();
  expect(api.request).not.toHaveBeenCalled();
}

describe('portal bindings part 1: unavailable is not empty, zero or success', () => {
  it('J056 exposes unavailable telemetry without requesting a speculative producer', async () => {
    const { result } = renderHook(usePlatformPerformance, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      telemetryAvailable: false, avgLatency: null, totalRequests: null,
      avgErrorRate: null, uptime: null,
    });
    expect(result.current.data?.unavailableReason).toMatch(/not available/i);
    await result.current.refetch();
    expectNoTransport();
  });

  it('J058 refuses attempt history, including manual retry, without a GET', async () => {
    const { result } = renderHook(() => useCompetencyAttempts('school-1', 'learner-1', 'unit-1', 'version-1'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toMatch(/not available/i);
    expect(result.current.data).toBeUndefined();
    await result.current.refetch();
    expectNoTransport();
  });

  it('J060 refuses award decision history rather than substituting eligibility', async () => {
    const { result } = renderHook(() => useCompetencyAwardDecisions({ organizationId: 'school-1', studentId: 'learner-1', programId: 'program-1' }), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toMatch(/not available/i);
    expect(result.current.data).toBeUndefined();
    await result.current.refetch();
    expectNoTransport();
  });

  it.each([
    ['J062 individual risk', () => fetchStudentRiskScore('learner-1')],
    ['J064 browser recipient insertion', () => createBulkNotificationRecords([{ user_id: 'learner-1', tenant_id: 'tenant-1' }])],
    ['J067 custom report authoring', () => saveCustomReport({ id: 'report-1', name: 'Test report', query_type: 'test', parameters: {}, created_at: '2026-12-22', updated_at: '2026-12-22' })],
    ['J069 browser login outcome', () => logLoginAttempt({ email: 'test@example.invalid', ip_address: '127.0.0.1', user_agent: 'test', success: true })],
    ['J071 legacy registration', () => registerStudentForCourse('learner-1', 'offering-1', 'enrolment-1')],
    ['J073 transcript without invented zero GPA', () => generateTranscript('enrolment-1')],
    ['J077 report card export', () => generateReportCard('learner-1', 'term-1')],
    ['J079 timetable export', () => generateTimetable('class-1')],
    ['J081 unbound learner option validation', () => validateOptionGroupSelections('learner-1', 'group-1')],
  ])('%s is explicitly not available and sends no request', async (_id, operation) => {
    await expect(operation()).rejects.toThrow(/not available/i);
    expectNoTransport();
  });

  it.each([401, 403, 404, 429, 500, 503])('J075 preserves HTTP %i without the absent legacy fallback', async (status) => {
    const failure = Object.assign(new Error('Flags unavailable'), { response: { status } });
    api.request.mockRejectedValue(failure);
    api.get.mockRejectedValue(failure);
    await expect(featureFlags.getAll()).rejects.toBe(failure);
    expect(api.request).toHaveBeenCalledExactlyOnceWith({ method: 'GET', url: '/feature-flags' });
    expect(api.get).not.toHaveBeenCalled();
  });

  it('J075 projects populated and empty canonical results', async () => {
    api.request.mockResolvedValueOnce({ data: [{ key: 'test-flag', enabled: true, description: 'Test flag' }] });
    expect(await featureFlags.getAll()).toEqual([{ key: 'test-flag', value: true, description: 'Test flag', updated_at: expect.any(String) }]);
    api.request.mockResolvedValueOnce({ data: [] });
    expect(await featureFlags.getAll()).toEqual([]);
  });
});
