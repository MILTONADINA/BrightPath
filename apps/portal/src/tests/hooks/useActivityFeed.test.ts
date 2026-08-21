import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/activities', () => ({
  fetchActivityFeed: vi.fn().mockResolvedValue([]),
  fetchTeacherActivityFeed: vi.fn().mockResolvedValue([]),
  fetchActivitiesByType: vi.fn().mockResolvedValue([]),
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

import {
  useActivities,
  useRecentTeacherActivity,
  useActivitiesByType,
  useRecentActivities,
  getActivityIcon,
  getActivityColor,
  formatActivityDescription,
} from '@/hooks/useActivityFeed';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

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

describe('useActivitiesByType', () => {
  it('returns query result for a type', () => {
    const { result } = renderHook(() => useActivitiesByType('student_enrolled'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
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
      created_at: null,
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
      created_at: null,
      profiles: null,
    };
    const result = formatActivityDescription(activity);
    expect(result).toContain('Someone');
  });
});
