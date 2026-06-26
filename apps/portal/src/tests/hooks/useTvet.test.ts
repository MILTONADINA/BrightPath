import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// backendApi's response interceptor ALREADY unwraps the {success,data,meta}
// envelope (backend-api-client.ts), so a list GET resolves to { data: [<rows>] }
// and a detail/stats GET to { data: <object> } — NOT the double-wrapped
// { data: { data: ... } } shape. These mocks reproduce that real post-unwrap
// shape so the value assertions below fail if any hook reverts to `data.data`.
const SAMPLE_LIST = [{ id: 'row1', code: 'CU-1', title: 'Sample Unit' }];
const SAMPLE_STATS = {
  totalCompetencyUnits: 5,
  activeAttachments: 3,
  pendingAttachmentApprovals: 2,
};

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [{ id: 'row1', code: 'CU-1', title: 'Sample Unit' }] }),
    post: vi.fn().mockResolvedValue({ data: { id: 'new1' } }),
    patch: vi.fn().mockResolvedValue({ data: { id: 'upd1' } }),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/lib/api/tvet', () => ({
  fetchTVETPrincipalStats: vi.fn().mockResolvedValue({}),
  fetchTrades: vi.fn().mockResolvedValue([]),
  fetchPartners: vi.fn().mockResolvedValue([]),
  fetchTVETLiaisonStats: vi.fn().mockResolvedValue({}),
  fetchPlacements: vi.fn().mockResolvedValue([]),
  fetchTVETHODStats: vi.fn().mockResolvedValue({}),
  fetchCompetencyUnitsWithAssignments: vi.fn().mockResolvedValue([]),
  fetchTVETWorkshopStats: vi.fn().mockResolvedValue({}),
  fetchEquipment: vi.fn().mockResolvedValue([]),
  fetchInstructorUnits: vi.fn().mockResolvedValue([]),
  fetchPendingAssessmentsCount: vi.fn().mockResolvedValue(0),
  fetchInstructorWorkload: vi.fn().mockResolvedValue([]),
  fetchCompetencyPassRates: vi.fn().mockResolvedValue({}),
  assignInstructorToUnit: vi.fn().mockResolvedValue(undefined),
  fetchPendingLogbooksCount: vi.fn().mockResolvedValue(0),
  fetchInstructorTraineeCount: vi.fn().mockResolvedValue(0),
  updateEquipmentStatus: vi.fn().mockResolvedValue(undefined),
  logEquipmentMaintenance: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import {
  useCompetencyUnits,
  useCompetencyUnit,
  useCreateCompetencyUnit,
  useUpdateCompetencyUnit,
  useDeleteCompetencyUnit,
  useCompetencyAssessments,
  useCreateCompetencyAssessment,
  useUpdateCompetencyAssessment,
  useIndustryAttachments,
  useIndustryAttachment,
  useCreateIndustryAttachment,
  useApproveAttachment,
  useStartAttachment,
  useCompleteAttachment,
  useLogbookEntries,
  useAddLogbookEntry,
  useApproveLogbookEntry,
  useStudentCompetencyProgress,
  useTvetStats,
  useTVETPrincipalStats,
  useTVETTrades,
  useTVETPartners,
  useTVETLiaisonStats,
  useTVETPlacements,
  useTVETHODStats,
  useTVETCompetencyUnits,
  useTVETWorkshopStats,
  useTVETEquipment,
  useTVETInstructorUnits,
  useTVETPendingAssessments,
  useTVETInstructorWorkload,
  useTVETCompetencyPassRates,
  useTVETAssignInstructor,
  useAttachmentStats,
  useInstructorPendingLogbooks,
  useInstructorTraineeCount,
  useUpdateEquipmentStatus,
  useLogEquipmentMaintenance,
} from '@/hooks/useTvet';
import { backendApi } from '@/lib/backend-api';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCompetencyUnits', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useCompetencyUnits(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  // Regression guard: backendApi already unwraps the envelope, so the hook must
  // surface the bare array. Fails if a hook reverts to `data.data` (→ undefined).
  it('surfaces the unwrapped row array (not data.data)', async () => {
    const { result } = renderHook(() => useCompetencyUnits(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(SAMPLE_LIST);
  });

  // Regression guard: the backend returns RAW competency_units rows whose
  // columns are unit_code / unit_title and an integer `level`. The component
  // contract reads unit.code / unit.title / string level, so the hook must
  // normalize. Fails if the mapping is dropped (table cells + search go blank).
  it('normalizes unit_code/unit_title and stringifies level', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({
      data: [
        {
          id: 'cu7',
          unit_code: 'ENG-101',
          unit_title: 'Engine Diagnostics',
          level: 4,
          theory_hours: 10,
        },
      ],
    });
    const { result } = renderHook(() => useCompetencyUnits(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const unit = result.current.data?.[0];
    expect(unit?.code).toBe('ENG-101');
    expect(unit?.title).toBe('Engine Diagnostics');
    expect(unit?.level).toBe('4');
  });
});

describe('useCompetencyUnit', () => {
  it('returns query result for valid id', () => {
    const { result } = renderHook(() => useCompetencyUnit('cu1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when id is empty', () => {
    const { result } = renderHook(() => useCompetencyUnit(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCreateCompetencyUnit', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateCompetencyUnit(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateCompetencyUnit', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateCompetencyUnit(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('PATCHes the unit by id, checks permission and logs audit', async () => {
    vi.mocked(backendApi.patch).mockResolvedValueOnce({ data: { id: 'cu1' } });
    const { result } = renderHook(() => useUpdateCompetencyUnit(), { wrapper });
    result.current.mutate({ id: 'cu1', unit_title: 'Updated' });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(requirePermission).toHaveBeenCalledWith('u1', 'update', 'competency_units', 'cu1');
    expect(backendApi.patch).toHaveBeenCalledWith('/tvet/competency-units/cu1', { unit_title: 'Updated' });
    expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({ action: 'competency_unit.updated', entityId: 'cu1' }));
  });
});

describe('useDeleteCompetencyUnit', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDeleteCompetencyUnit(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('DELETEs the unit by id, checks permission and logs audit', async () => {
    vi.mocked(backendApi.delete).mockResolvedValueOnce({});
    const { result } = renderHook(() => useDeleteCompetencyUnit(), { wrapper });
    result.current.mutate('cu9');
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(requirePermission).toHaveBeenCalledWith('u1', 'delete', 'competency_units', 'cu9');
    expect(backendApi.delete).toHaveBeenCalledWith('/tvet/competency-units/cu9');
    expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({ action: 'competency_unit.deleted', entityId: 'cu9' }));
  });
});

describe('useCompetencyAssessments', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useCompetencyAssessments(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('surfaces the unwrapped row array (not data.data)', async () => {
    const { result } = renderHook(() => useCompetencyAssessments(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(SAMPLE_LIST);
  });
});

describe('useCreateCompetencyAssessment', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateCompetencyAssessment(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateCompetencyAssessment', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateCompetencyAssessment(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useIndustryAttachments', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useIndustryAttachments(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('surfaces the unwrapped row array (not data.data)', async () => {
    const { result } = renderHook(() => useIndustryAttachments(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(SAMPLE_LIST);
  });
});

describe('useIndustryAttachment', () => {
  it('returns query result for valid id', () => {
    const { result } = renderHook(() => useIndustryAttachment('att1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when id is empty', () => {
    const { result } = renderHook(() => useIndustryAttachment(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCreateIndustryAttachment', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateIndustryAttachment(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useApproveAttachment', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useApproveAttachment(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useStartAttachment', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useStartAttachment(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useCompleteAttachment', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCompleteAttachment(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useLogbookEntries', () => {
  it('returns query result for valid attachmentId', () => {
    const { result } = renderHook(() => useLogbookEntries('att1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when attachmentId is empty', () => {
    const { result } = renderHook(() => useLogbookEntries(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useAddLogbookEntry', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useAddLogbookEntry(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useApproveLogbookEntry', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useApproveLogbookEntry(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useStudentCompetencyProgress', () => {
  it('returns query result for valid studentId', () => {
    const { result } = renderHook(() => useStudentCompetencyProgress('stu1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when studentId is empty', () => {
    const { result } = renderHook(() => useStudentCompetencyProgress(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useTvetStats', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useTvetStats(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('surfaces the unwrapped stats object (not data.data)', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({ data: SAMPLE_STATS });
    const { result } = renderHook(() => useTvetStats(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(SAMPLE_STATS);
  });
});

describe('useTVETPrincipalStats', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useTVETPrincipalStats('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useTVETPrincipalStats(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useTVETTrades', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useTVETTrades('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTVETPartners', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useTVETPartners('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTVETLiaisonStats', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useTVETLiaisonStats('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTVETPlacements', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useTVETPlacements('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTVETHODStats', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useTVETHODStats('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTVETCompetencyUnits', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useTVETCompetencyUnits('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTVETWorkshopStats', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useTVETWorkshopStats('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTVETEquipment', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useTVETEquipment('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTVETInstructorUnits', () => {
  it('returns query result when both ids provided', () => {
    const { result } = renderHook(() => useTVETInstructorUnits('t1', 'u1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useTVETInstructorUnits(undefined, 'u1'), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useTVETPendingAssessments', () => {
  it('returns query result when both ids provided', () => {
    const { result } = renderHook(() => useTVETPendingAssessments('t1', 'u1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTVETInstructorWorkload', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useTVETInstructorWorkload('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTVETCompetencyPassRates', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useTVETCompetencyPassRates('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTVETAssignInstructor', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useTVETAssignInstructor(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useAttachmentStats', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useAttachmentStats('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useAttachmentStats(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  // Finding B: hits the real /tvet/stats route and projects its fields into the
  // { pending, active, completed } shape the principal dashboard card consumes.
  it('maps /tvet/stats fields into the card shape', async () => {
    const getMock = vi.mocked(backendApi.get).mockResolvedValueOnce({ data: SAMPLE_STATS });
    const { result } = renderHook(() => useAttachmentStats('t1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getMock).toHaveBeenCalledWith('/tvet/stats');
    expect(result.current.data).toEqual({
      pending: SAMPLE_STATS.pendingAttachmentApprovals,
      active: SAMPLE_STATS.activeAttachments,
      completed: 0,
    });
  });
});

describe('useInstructorPendingLogbooks', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useInstructorPendingLogbooks('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useInstructorTraineeCount', () => {
  it('returns query result when both ids provided', () => {
    const { result } = renderHook(() => useInstructorTraineeCount('t1', 'u1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useUpdateEquipmentStatus', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateEquipmentStatus(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useLogEquipmentMaintenance', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useLogEquipmentMaintenance(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
