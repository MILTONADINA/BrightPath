/**
 * Regression test for R34-02: Teacher "individual recipient" messaging.
 *
 * The individual-recipient send used to POST /users/profiles/by-ids — a route
 * the backend never registers (404) — so every individual send aborted with a
 * "Failed to send message" toast. The fix resolves the selected recipients
 * locally by filtering the already-loaded allParents/classParents lists.
 *
 * These tests exercise the SMS channel (sendSMSAsync from the normally-mocked
 * useSMS) so the assertion does not depend on the source's dynamic require of
 * @/hooks/useMessages. They fail against the old implementation, which routed
 * individual recipients through the dead /users/profiles/by-ids round-trip.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const backendPost = vi.fn();
const backendGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...a: unknown[]) => backendGet(...a),
    post: (...a: unknown[]) => backendPost(...a),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const fetchOrganizationParents = vi.fn();
const fetchClassParents = vi.fn();
vi.mock('@/lib/api/students', () => ({
  fetchAllParents: (...a: unknown[]) => fetchOrganizationParents(...a),
  fetchClassParents: (...a: unknown[]) => fetchClassParents(...a),
}));

const fetchTeacherParents = vi.fn();
vi.mock('@/lib/api/teacher', () => ({
  fetchAllParents: (...a: unknown[]) => fetchTeacherParents(...a),
}));

vi.mock('@/lib/api/notifications', () => ({
  fetchSentNotifications: vi.fn().mockResolvedValue([]),
}));

// profile.ts no longer exports fetchProfilesByIds; provide a spy to PROVE the
// hook never calls it (the dead /users/profiles/by-ids round-trip is gone).
const fetchProfilesByIds = vi.fn();
vi.mock('@/lib/api/profile', () => ({
  fetchProfilesByIds: (...a: unknown[]) => fetchProfilesByIds(...a),
}));

// sendSMSAsync from useSMS is the assertable send path (it is a normal import,
// unlike the dynamically-required @/hooks/useMessages).
const sendSMSAsync = vi.fn().mockResolvedValue({ success: true });
vi.mock('@/hooks/useSMS', () => ({
  useSMS: () => ({ sendSMSAsync, isLoading: false }),
}));
vi.mock('@/hooks/useWhatsApp', () => ({
  useWhatsApp: () => ({ sendWhatsAppAsync: vi.fn(), isLoading: false }),
}));
vi.mock('@/hooks/useQuota', () => ({
  useQuota: () => ({ status: { unlimited: true, allowed: true } }),
}));
vi.mock('@/hooks/useTeacherCourses', () => ({
  useTeacherCourses: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/hooks/useAI', () => ({
  useAIMessageDraft: () => ({ suggestMessage: vi.fn(), isLoading: false }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
  }),
}));
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { useTeacherMessagesLogic } from '@/pages/teacher/hooks/useTeacherMessagesLogic';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useTeacherMessagesLogic — individual recipients (R34-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchTeacherParents.mockResolvedValue([
      { id: 'p1', full_name: 'Parent One', email: 'p1@example.com', phone: '111' },
      { id: 'p2', full_name: 'Parent Two', email: 'p2@example.com', phone: '222' },
      { id: 'p3', full_name: 'Parent Three', email: 'p3@example.com', phone: '333' },
    ]);
    fetchClassParents.mockResolvedValue([]);
  });

  it('loads the all-parent audience from the JWT-scoped teacher endpoint', async () => {
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });

    await waitFor(() => expect(result.current.recipientCount).toBe(3));

    expect((result.current.allParents as Array<{ id: string }>).map((parent) => parent.id)).toEqual([
      'p1',
      'p2',
      'p3',
    ]);
    expect(fetchTeacherParents).toHaveBeenCalledTimes(1);
    expect(fetchTeacherParents).toHaveBeenCalledWith('s1');
    expect(fetchOrganizationParents).not.toHaveBeenCalled();
  });

  it('resolves selected individual recipients from the loaded list (no /users/profiles/by-ids)', async () => {
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });

    act(() => result.current.setRecipientType('individual'));
    act(() => result.current.setChannel('sms'));
    // The composer checkbox list is populated from allParents (await the query).
    await waitFor(() =>
      expect((result.current.allParents as unknown[])?.length).toBe(3),
    );

    act(() => result.current.setSelectedRecipients(['p1', 'p3']));
    act(() => {
      result.current.setSubject('Hello');
      result.current.setBody('World');
    });

    await act(async () => {
      await result.current.handleSend();
    });

    // p1/p3 phones were resolved LOCALLY from allParents and sent.
    expect(sendSMSAsync).toHaveBeenCalledTimes(1);
    expect(sendSMSAsync.mock.calls[0][0].to).toEqual(['111', '333']);
    // ...and the dead round-trip is never made.
    expect(fetchProfilesByIds).not.toHaveBeenCalled();
    const deadCall = backendPost.mock.calls.find(
      (c) => typeof c[0] === 'string' && c[0].includes('/users/profiles/by-ids'),
    );
    expect(deadCall).toBeUndefined();
  });

  it('ignores selected ids that are not in the loaded list', async () => {
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });

    act(() => result.current.setRecipientType('individual'));
    act(() => result.current.setChannel('sms'));
    await waitFor(() =>
      expect((result.current.allParents as unknown[])?.length).toBe(3),
    );

    act(() => result.current.setSelectedRecipients(['p2', 'ghost']));
    act(() => {
      result.current.setSubject('Subj');
      result.current.setBody('Body');
    });

    await act(async () => {
      await result.current.handleSend();
    });

    // Only p2 resolves; 'ghost' (not in the loaded list) is dropped.
    expect(sendSMSAsync).toHaveBeenCalledTimes(1);
    expect(sendSMSAsync.mock.calls[0][0].to).toEqual(['222']);
    expect(fetchProfilesByIds).not.toHaveBeenCalled();
  });

  it('preserves the class-recipient path without loading the all-parent audience', async () => {
    fetchClassParents.mockResolvedValue([
      { id: 'class-p1', full_name: 'Class Parent One', phone: '441' },
      { id: 'class-p2', full_name: 'Class Parent Two', phone: '442' },
    ]);
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });

    await waitFor(() => expect(fetchTeacherParents).toHaveBeenCalledTimes(1));
    fetchTeacherParents.mockClear();

    act(() => result.current.setRecipientType('class'));
    act(() => result.current.setSelectedClassId('class-section-real'));

    await waitFor(() => expect(result.current.recipientCount).toBe(2));

    expect((result.current.classParents as Array<{ id: string }>).map((parent) => parent.id)).toEqual([
      'class-p1',
      'class-p2',
    ]);
    expect(fetchClassParents).toHaveBeenCalledTimes(1);
    expect(fetchClassParents).toHaveBeenCalledWith('class-section-real');
    expect(fetchTeacherParents).not.toHaveBeenCalled();
    expect(fetchOrganizationParents).not.toHaveBeenCalled();
  });
});
