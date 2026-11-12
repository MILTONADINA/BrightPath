/**
 * FR-008 (BP-BLUEPRINT-0065-R01-AC-001) portal half: with the cohort-export flag ON the
 * student export entry points request the server job (request dialog) and never build
 * a file from loaded rows or call the synchronous route; with the flag OFF the legacy
 * behaviour is unchanged and no flag request is made. Written, not run.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1' } }),
}));
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));
const mockIsEnabled = vi.fn(async () => true);
vi.mock('@/lib/featureFlags', () => ({
  featureFlags: { isEnabled: (...a: unknown[]) => mockIsEnabled(...(a as [])) },
}));

import { useExport } from '@/hooks/useExport';
import {
  closeCohortExportRequest,
  useCohortExportRequestPrefill,
} from '@/lib/cohort-exports/request-intent-store';

function prefill() {
  return renderHook(() => useCohortExportRequestPrefill()).result.current;
}

beforeEach(() => {
  mockGet.mockReset();
  mockIsEnabled.mockClear();
  closeCohortExportRequest();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('FR-008 flag ON', () => {
  beforeEach(() => vi.stubEnv('VITE_FF_COHORT_EXPORTS', 'true'));

  it('routes exportStudents to the server-job request dialog, not the synchronous route', async () => {
    const { result } = renderHook(() => useExport());
    await result.current.exportStudents('csv');
    expect(mockGet).not.toHaveBeenCalled();
    expect(prefill()).toEqual({ source: 'Students', filters: {} });
  });

  it('never builds a student file from loaded rows', async () => {
    const createElement = vi.spyOn(document, 'createElement');
    const { result } = renderHook(() => useExport());
    await result.current.exportToCSV([{ name: 'A' }], 'students');
    expect(createElement).not.toHaveBeenCalledWith('a');
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(prefill()).toEqual({ source: 'Students', filters: {} });
  });

  it('falls back to legacy only when the runtime flag fails closed', async () => {
    mockIsEnabled.mockResolvedValueOnce(false);
    mockGet.mockResolvedValue({ data: new Blob(['x']) });
    const { result } = renderHook(() => useExport());
    await result.current.exportStudents('csv');
    expect(mockGet).toHaveBeenCalledWith('/export/students/csv?tenantId=t1', { responseType: 'blob' });
    expect(prefill()).toBeNull();
  });
});

describe('FR-008 flag OFF', () => {
  beforeEach(() => vi.stubEnv('VITE_FF_COHORT_EXPORTS', ''));

  it('keeps the legacy student export and makes no flag request', async () => {
    mockGet.mockResolvedValue({ data: new Blob(['x']) });
    const { result } = renderHook(() => useExport());
    await result.current.exportStudents('csv');
    expect(mockGet).toHaveBeenCalledWith('/export/students/csv?tenantId=t1', { responseType: 'blob' });
    expect(mockIsEnabled).not.toHaveBeenCalled();
    expect(prefill()).toBeNull();
  });

  it('keeps the legacy client CSV for other callers unchanged', async () => {
    const { result } = renderHook(() => useExport());
    await result.current.exportToCSV([{ name: 'A' }], 'students');
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(mockIsEnabled).not.toHaveBeenCalled();
  });
});
