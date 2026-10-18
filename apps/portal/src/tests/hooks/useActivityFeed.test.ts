import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: vi.fn().mockResolvedValue({ data: [] }) },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

import { backendApi } from '@/lib/backend-api';
import type { ActivityFeedItem } from '@/lib/api/activities';

import {
  useActivities,
  useRecentTeacherActivity,
  useRecentActivities,
  getActivityIcon,
  getActivityColor,
  formatActivityDescription,
} from '@/hooks/useActivityFeed';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

it.each([
  ['tenant', () => useActivities()],
  ['teacher', () => useRecentTeacherActivity('teacher-1')],
])('renders a %s feed entry with no audit actor', async (_name, useHook) => {
  const item: ActivityFeedItem = {
    id: 'system-event', tenant_id: 't1', user_id: null,
    action: 'student_created', entity_type: 'student', entity_id: 'student-1',
    created_at: '2026-10-18T00:00:00.000Z',
  };
  vi.mocked(backendApi.get).mockResolvedValueOnce({ data: [item] });

  const { result } = renderHook(useHook, { wrapper });

  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data).toHaveLength(1);
  expect(result.current.data?.[0].profiles).toBeNull();
  expect(result.current.data?.map(formatActivityDescription)).toEqual(['Someone student created']);
});

describe('useActivities', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => useActivities(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts custom limit', () => {
    const { result } = renderHook(() => useActivities(5), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useRecentTeacherActivity', () => {
  it('returns query result for a teacher', () => {
    const { result } = renderHook(() => useRecentTeacherActivity('teacher1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts custom limit', () => {
    const { result } = renderHook(() => useRecentTeacherActivity('teacher1', 5), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useRecentActivities', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useRecentActivities(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('getActivityIcon', () => {
  it('returns known icon for student_enrolled', () => {
    expect(getActivityIcon('student_enrolled')).toBe('👨‍🎓');
  });

  it('returns default icon for unknown type', () => {
    expect(getActivityIcon('unknown_type')).toBe('📌');
  });
});

describe('getActivityColor', () => {
  it('returns color for payment_received', () => {
    expect(getActivityColor('payment_received')).toBe('#059669');
  });

  it('returns default color for unknown type', () => {
    expect(getActivityColor('unknown_type')).toBe('#4b5563');
  });
});

describe('formatActivityDescription', () => {
  it('formats description with actor name', () => {
    const activity = {
      id: '1',
      type: 'grade_submitted',
      action: 'grade_submitted',
      entity_type: 'grade',
      entity_id: null,
      metadata: null,
      created_at: '2026-06-02T08:00:00.000Z',
      profiles: { full_name: 'Alice', avatar_url: null },
    };
    const result = formatActivityDescription(activity);
    expect(result).toContain('Alice');
    expect(result).toContain('grade submitted');
  });

  it('uses "Someone" when profiles is null', () => {
    const activity = {
      id: '2',
      type: 'attendance_marked',
      action: 'attendance_marked',
      entity_type: 'attendance',
      entity_id: null,
      metadata: null,
      created_at: '2026-06-02T08:00:00.000Z',
      profiles: null,
    };
    const result = formatActivityDescription(activity);
    expect(result).toContain('Someone');
  });
});

it('preserves the teacher feed ISO timestamp and null metadata', async () => {
  vi.mocked(backendApi.get).mockResolvedValueOnce({ data: [{
    id: 'activity-1', action: 'grade.entered', entity_type: 'grade',
    entity_id: 'grade-1', created_at: '2026-06-02T08:00:00.000Z', details: null,
  }] });
  const { result } = renderHook(() => useRecentTeacherActivity('teacher-1'), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data?.[0].created_at).toBe('2026-06-02T08:00:00.000Z');
  expect(result.current.data?.[0].metadata).toBeNull();
});
