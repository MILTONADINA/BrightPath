import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/university', () => ({
  fetchVCStats: vi.fn().mockResolvedValue({}),
  fetchFaculties: vi.fn().mockResolvedValue([]),
  fetchVCAnnouncements: vi.fn().mockResolvedValue([]),
  fetchDeanStats: vi.fn().mockResolvedValue({}),
  fetchDeanDepartments: vi.fn().mockResolvedValue([]),
  fetchDeanCourseSections: vi.fn().mockResolvedValue([]),
  fetchLecturerStats: vi.fn().mockResolvedValue({}),
  fetchLecturerCourses: vi.fn().mockResolvedValue([]),
  fetchRegistrarStats: vi.fn().mockResolvedValue({}),
  fetchRecentStudents: vi.fn().mockResolvedValue([]),
  fetchTranscriptRequests: vi.fn().mockResolvedValue([]),
  fetchDVCStats: vi.fn().mockResolvedValue({}),
  fetchDVCFaculties: vi.fn().mockResolvedValue([]),
  fetchResearchProjects: vi.fn().mockResolvedValue([]),
  fetchThesisSubmissions: vi.fn().mockResolvedValue({ items: [], next_cursor: null }),
  fetchPendingTheses: vi.fn().mockResolvedValue({ items: [], next_cursor: null }),
  fetchDeptChairStats: vi.fn().mockResolvedValue({}),
  fetchDeptCourses: vi.fn().mockResolvedValue([]),
  fetchDeptStaff: vi.fn().mockResolvedValue([]),
}));

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

import {
  useVCStats,
  useVCFaculties,
  useVCAnnouncements,
  useDeanStats,
  useDeanDepartments,
  useDeanCourseSections,
  useLecturerStats,
  useLecturerCourses,
  useRegistrarStats,
  useRecentStudents,
  useTranscriptRequests,
  useDVCStats,
  useDVCFaculties,
  useResearchProjects,
  useThesisSubmissions,
  useDeptChairStats,
  useDeptCourses,
  useDeptStaff,
} from '@/hooks/useUniversity';

describe('useVCStats', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useVCStats('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useVCStats(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useVCFaculties', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useVCFaculties('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useVCFaculties(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useVCAnnouncements', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useVCAnnouncements('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useDeanStats', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useDeanStats('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useDeanStats(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useDeanDepartments', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useDeanDepartments('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useDeanCourseSections', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useDeanCourseSections('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useLecturerStats', () => {
  it('returns query result when both ids provided', () => {
    const { result } = renderHook(() => useLecturerStats('t1', 'u1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useLecturerStats(undefined, 'u1'), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is disabled when userId is undefined', () => {
    const { result } = renderHook(() => useLecturerStats('t1', undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useLecturerCourses', () => {
  it('returns query result when both ids provided', () => {
    const { result } = renderHook(() => useLecturerCourses('t1', 'u1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useRegistrarStats', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useRegistrarStats('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useRecentStudents', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useRecentStudents('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useTranscriptRequests', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useTranscriptRequests('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useDVCStats', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useDVCStats('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useDVCFaculties', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useDVCFaculties('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useResearchProjects', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useResearchProjects('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useThesisSubmissions', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useThesisSubmissions('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useDeptChairStats', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useDeptChairStats('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useDeptCourses', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useDeptCourses('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useDeptStaff', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useDeptStaff('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});
