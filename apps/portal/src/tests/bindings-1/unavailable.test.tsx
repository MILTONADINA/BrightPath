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
import { registerStudentForCourse, generateTranscript } from '@/lib/api/tertiary';
import { validateOptionGroupSelections } from '@/lib/subjects';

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

/** The server's refusal of a read the person holds no grant for. */
const refused = () => Object.assign(new Error('Not found'), { response: { status: 404 } });

function expectOnlyRead(path: string) {
  expect(new Set(api.get.mock.calls.map(([url]) => url))).toEqual(new Set([path]));
  expect(api.get).toHaveBeenCalledTimes(2);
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

  it('J058 a refused attempt history stays unknown, including after a retry', async () => {
    api.get.mockRejectedValue(refused());
    const { result } = renderHook(() => useCompetencyAttempts('school-1', 'learner-1', 'unit-1', 'version-1'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    await result.current.refetch();
    expect(result.current.data).toBeUndefined();
    expectOnlyRead('/tvet/students/learner-1/units/unit-1/attempts');
  });

  it('J060 a refused decision history stays unknown and is not replaced by eligibility', async () => {
    api.get.mockRejectedValue(refused());
    const { result } = renderHook(() => useCompetencyAwardDecisions({ organizationId: 'school-1', studentId: 'learner-1', programId: 'program-1' }), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    await result.current.refetch();
    expect(result.current.data).toBeUndefined();
    expectOnlyRead('/tvet/students/learner-1/awards/decisions');
  });

  it.each([
    ['J062 individual risk', () => fetchStudentRiskScore('learner-1')],
    ['J064 browser recipient insertion', () => createBulkNotificationRecords([{ user_id: 'learner-1', tenant_id: 'tenant-1' }])],
    ['J067 custom report authoring', () => saveCustomReport({ id: 'report-1', name: 'Test report', query_type: 'test', parameters: {}, created_at: '2026-12-22', updated_at: '2026-12-22' })],
    ['J071 legacy registration', () => registerStudentForCourse('learner-1', 'offering-1', 'enrolment-1')],
    ['J073 transcript without invented zero GPA', () => generateTranscript('enrolment-1')],
    ['J081 unbound learner option validation', () => validateOptionGroupSelections('learner-1', 'group-1')],
  ])('%s is explicitly not available and sends no request', async (_id, operation) => {
    await expect(operation()).rejects.toThrow(/not available/i);
    expectNoTransport();
  });
});
