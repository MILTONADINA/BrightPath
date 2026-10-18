import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/assignments', () => ({
  fetchAssignmentReminders: vi.fn().mockResolvedValue([]),
  createAssignmentReminders: vi.fn().mockResolvedValue([{ id: 'r1' }]),
  updateAssignmentReminder: vi.fn().mockResolvedValue({ id: 'r1' }),
  deleteAssignmentReminder: vi.fn().mockResolvedValue({}),
  // Needed by re-export of AssignmentReminderType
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

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import {
  useAssignmentReminders,
  useCreateReminders,
  useUpdateReminder,
  useDeleteReminder,
  useCreateDefaultReminders,
  REMINDER_TYPE_LABELS,
  REMINDER_TYPE_DESCRIPTIONS,
} from '@/hooks/useAssignmentReminders';
import * as assignmentsApi from '@/lib/api/assignments';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAssignmentReminders', () => {
  it('returns query result for a given assignmentId', () => {
    const { result } = renderHook(() => useAssignmentReminders('asgn1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when assignmentId is empty string', () => {
    const { result } = renderHook(() => useAssignmentReminders(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCreateReminders', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateReminders(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateReminder', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateReminder(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('strips assignmentId from the PATCH body (regression: forbidNonWhitelisted 400)', async () => {
    const spy = vi.mocked(assignmentsApi.updateAssignmentReminder);
    spy.mockClear();
    const { result } = renderHook(() => useUpdateReminder(), { wrapper });

    // Mirror the real caller (AssignmentReminderConfig handleToggle)
    result.current.mutate({ id: 'r1', assignmentId: 'asgn1', is_enabled: true });

    await waitFor(() => expect(spy).toHaveBeenCalled());

    const [reminderId, body] = spy.mock.calls[0];
    expect(reminderId).toBe('r1');
    expect(body).not.toHaveProperty('assignmentId');
    expect(body).not.toHaveProperty('id');
    expect(body).toEqual({ is_enabled: true });
  });
});

describe('useDeleteReminder', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDeleteReminder(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useCreateDefaultReminders', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateDefaultReminders(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('REMINDER_TYPE_LABELS', () => {
  it('has labels for all reminder types', () => {
    expect(REMINDER_TYPE_LABELS).toHaveProperty('before_due');
    expect(REMINDER_TYPE_LABELS).toHaveProperty('after_due');
    expect(REMINDER_TYPE_LABELS).toHaveProperty('not_started');
    expect(REMINDER_TYPE_LABELS).toHaveProperty('in_progress');
  });

  it('before_due label is a non-empty string', () => {
    expect(typeof REMINDER_TYPE_LABELS.before_due).toBe('string');
    expect(REMINDER_TYPE_LABELS.before_due.length).toBeGreaterThan(0);
  });
});

describe('REMINDER_TYPE_DESCRIPTIONS', () => {
  it('has descriptions for all reminder types', () => {
    expect(REMINDER_TYPE_DESCRIPTIONS).toHaveProperty('before_due');
    expect(REMINDER_TYPE_DESCRIPTIONS).toHaveProperty('after_due');
    expect(REMINDER_TYPE_DESCRIPTIONS).toHaveProperty('not_started');
    expect(REMINDER_TYPE_DESCRIPTIONS).toHaveProperty('in_progress');
  });
});
