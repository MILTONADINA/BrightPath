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
import { render, screen, fireEvent, renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const backendPost =
  vi.fn<
    (
      url: string,
      body: { recipients: string[]; subject: string; body: string }
    ) => Promise<{ data: { id: string } }>
  >();
const backendGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...a: unknown[]) => backendGet(...a),
    post: (...args: Parameters<typeof backendPost>) => backendPost(...args),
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
const sendEmailMessage = vi.fn();
const messagesRead = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));
vi.mock('@/hooks/useMessages', () => ({
  useMessages: () => ({
    messages: [],
    isLoading: false,
    sendMessage: (...args: unknown[]) => sendEmailMessage(...args),
    isSending: false,
    error: messagesRead.error,
    refetch: messagesRead.refetch,
  }),
  useFeatureConfigurationPrompt: () => ({
    checkAndPrompt: vi.fn().mockResolvedValue(true),
    smsConfigured: true,
    whatsappConfigured: true,
  }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
  }),
}));
const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock('sonner', () => ({
  toast: { success: toastSuccess, error: toastError, info: vi.fn() },
}));

import { useTeacherMessagesLogic } from '@/pages/teacher/hooks/useTeacherMessagesLogic';
import {
  fetchAllParents,
  PARENT_MAX_PAGES,
  IncompleteParentsError,
} from '@/lib/api/teacher/parent-pagination';
import { sendMessage as sendInboxMessage } from '@/lib/api/messages';
import { TeacherMessageComposer } from '@/pages/teacher/TeacherMessageComposer';

vi.mock('@/hooks/useTeacher', () => ({
  useTeacherClassesWithDetails: () => ({ data: [], isLoading: false }),
}));

const guardians = Array.from({ length: 250 }, (_, i) => ({
  id: `parent-${String(i + 1).padStart(3, '0')}`,
  user_id: `profile-${i + 1}`,
  full_name: `Parent ${i + 1}`,
  phone: `phone-${i + 1}`,
}));

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useTeacherMessagesLogic — individual recipients (R34-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sendEmailMessage.mockResolvedValue({ id: 'email-message-1' });
    fetchTeacherParents.mockResolvedValue([
      {
        id: 'p1',
        user_id: 'profile-p1',
        full_name: 'Parent One',
        email: 'p1@example.com',
        phone: '111',
      },
      {
        id: 'p2',
        user_id: 'profile-p2',
        full_name: 'Parent Two',
        email: 'p2@example.com',
        phone: '222',
      },
      {
        id: 'p3',
        user_id: 'profile-p3',
        full_name: 'Parent Three',
        email: 'p3@example.com',
        phone: '333',
      },
    ]);
    fetchClassParents.mockResolvedValue([]);
    messagesRead.error = null;
    messagesRead.refetch.mockClear();
  });

  it('loads three pages: all 250 guardians are selectable and included in send-to-all', async () => {
    fetchTeacherParents.mockImplementation(fetchAllParents);
    sendEmailMessage.mockImplementation(sendInboxMessage);
    backendPost.mockReset().mockResolvedValue({ data: { id: 'sent' } });
    backendGet
      .mockReset()
      .mockResolvedValueOnce({ data: guardians.slice(0, 100) })
      .mockResolvedValueOnce({ data: guardians.slice(100, 200) })
      .mockResolvedValueOnce({ data: guardians.slice(200) });
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });
    await waitFor(() => expect(result.current.recipientCount).toBe(250));
    expect(backendGet.mock.calls).toEqual([
      ['/teacher/parents', { params: { limit: 100 } }],
      ['/teacher/parents', { params: { limit: 100, after: 'parent-100' } }],
      ['/teacher/parents', { params: { limit: 100, after: 'parent-200' } }],
    ]);
    act(() => result.current.setRecipientType('individual'));
    render(React.createElement(TeacherMessageComposer, result.current));
    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(250);
    fireEvent.click(checkboxes[249]);
    expect(result.current.selectedRecipients).toEqual(['parent-250']);
    act(() => {
      result.current.setRecipientType('all_parents');
      result.current.setSubject('Everyone');
      result.current.setBody('Announcement');
    });
    await act(async () => result.current.handleSend());
    expect(sendEmailMessage).toHaveBeenCalledTimes(3);
    expect(backendPost.mock.calls.map((call) => call[1].recipients.length)).toEqual([100, 100, 50]);
    expect(backendPost.mock.calls.flatMap((call) => call[1].recipients)).toEqual(
      guardians.map((parent) => parent.user_id)
    );
    expect(backendPost.mock.calls.every((call) => call[0] === '/communication/messages')).toBe(
      true
    );
  });

  it('a send failure reports the accepted prefix and never replays an ambiguous batch', async () => {
    fetchTeacherParents.mockResolvedValue(guardians);
    sendEmailMessage
      .mockResolvedValueOnce({ id: 'first-batch' })
      .mockRejectedValueOnce(new Error('network lost'));
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });
    await waitFor(() => expect(result.current.recipientCount).toBe(250));
    act(() => {
      result.current.setSubject('Everyone');
      result.current.setBody('Announcement');
    });
    await act(async () => result.current.handleSend());
    expect(sendEmailMessage).toHaveBeenCalledTimes(2);
    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining('100 of 250 recipients were accepted')
    );
    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining('failed batch may have been delivered')
    );
    expect(result.current.body).toBe('Announcement');
  });

  it('send-to-all SMS also includes all 250 guardians in bounded writes', async () => {
    fetchTeacherParents.mockResolvedValue(guardians);
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });
    await waitFor(() => expect(result.current.recipientCount).toBe(250));
    act(() => {
      result.current.setChannel('sms');
      result.current.setSubject('Everyone');
      result.current.setBody('Announcement');
    });
    await act(async () => result.current.handleSend());
    expect(sendSMSAsync).toHaveBeenCalledTimes(3);
    expect(sendSMSAsync.mock.calls.flatMap((call) => call[0].to)).toEqual(
      guardians.map((parent) => parent.phone)
    );
  });

  it('a failing second page refuses all-parent delivery and visibly marks the selector incomplete', async () => {
    fetchTeacherParents.mockImplementation(fetchAllParents);
    backendGet
      .mockReset()
      .mockResolvedValueOnce({ data: guardians.slice(0, 100) })
      .mockRejectedValue(new Error('page two unavailable'));
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.parentsIncomplete).toBe(true);
    expect(result.current.allParents).toBeUndefined();
    act(() => {
      result.current.setSubject('Everyone');
      result.current.setBody('Announcement');
    });
    await act(async () => result.current.handleSend());
    expect(sendEmailMessage).not.toHaveBeenCalled();
    expect(sendSMSAsync).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('Parent list is incomplete'));
    act(() => result.current.setRecipientType('individual'));
    render(React.createElement(TeacherMessageComposer, result.current));
    expect(screen.getByRole('alert')).toHaveTextContent('Parent list is incomplete');
    expect(screen.getByRole('button', { name: /Send to/ })).toBeDisabled();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('one page keeps all guardians selectable and sendable', async () => {
    fetchTeacherParents.mockImplementation(fetchAllParents);
    backendGet.mockReset().mockResolvedValue({ data: guardians.slice(0, 3) });
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });
    await waitFor(() => expect(result.current.recipientCount).toBe(3));
    expect(result.current.parentsIncomplete).toBe(false);
    act(() => {
      result.current.setSubject('One page');
      result.current.setBody('Body');
      result.current.setRecipientType('individual');
    });
    render(React.createElement(TeacherMessageComposer, result.current));
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    act(() => result.current.setRecipientType('all_parents'));
    await act(async () => result.current.handleSend());
    expect(sendEmailMessage).toHaveBeenCalledWith({
      subject: 'One page',
      body: 'Body',
      recipients: guardians.slice(0, 3).map((parent) => parent.user_id),
    });
    expect(backendGet).toHaveBeenCalledTimes(1);
  });

  it('the page bound and a stalled cursor throw typed incomplete errors, never partial data', async () => {
    backendGet.mockReset().mockImplementation(() =>
      Promise.resolve({
        data: Array.from({ length: 100 }, () => ({
          id: `page-${String(backendGet.mock.calls.length).padStart(3, '0')}`,
          user_id: 'u',
          full_name: 'Parent',
        })),
      })
    );
    await expect(fetchAllParents('s1')).rejects.toMatchObject({
      name: 'IncompleteParentsError',
      reason: 'page-bound',
    });
    expect(backendGet).toHaveBeenCalledTimes(PARENT_MAX_PAGES);
    backendGet.mockReset().mockResolvedValue({ data: guardians.slice(0, 100) });
    await expect(fetchAllParents('s1')).rejects.toBeInstanceOf(IncompleteParentsError);
    expect(backendGet).toHaveBeenCalledTimes(2);
  });

  it('propagates the sent-mail error and retry contract to the routed page', () => {
    messagesRead.error = new Error('sent mailbox offline');
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });
    expect(result.current.messagesError).toBe(messagesRead.error);
    result.current.refetchMessages();
    expect(messagesRead.refetch).toHaveBeenCalledTimes(1);
  });

  it('loads the all-parent audience from the JWT-scoped teacher endpoint', async () => {
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });

    await waitFor(() => expect(result.current.recipientCount).toBe(3));

    expect((result.current.allParents as Array<{ id: string }>).map((parent) => parent.id)).toEqual(
      ['p1', 'p2', 'p3']
    );
    expect(fetchTeacherParents).toHaveBeenCalledTimes(1);
    expect(fetchTeacherParents).toHaveBeenCalledWith('s1');
    expect(fetchOrganizationParents).not.toHaveBeenCalled();
  });

  it('resolves selected individual recipients from the loaded list (no /users/profiles/by-ids)', async () => {
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });

    act(() => result.current.setRecipientType('individual'));
    act(() => result.current.setChannel('sms'));
    // The composer checkbox list is populated from allParents (await the query).
    await waitFor(() => expect((result.current.allParents as unknown[])?.length).toBe(3));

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
      (c) => typeof c[0] === 'string' && c[0].includes('/users/profiles/by-ids')
    );
    expect(deadCall).toBeUndefined();
  });

  it('ignores selected ids that are not in the loaded list', async () => {
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });

    act(() => result.current.setRecipientType('individual'));
    act(() => result.current.setChannel('sms'));
    await waitFor(() => expect((result.current.allParents as unknown[])?.length).toBe(3));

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

    expect(
      (result.current.classParents as Array<{ id: string }>).map((parent) => parent.id)
    ).toEqual(['class-p1', 'class-p2']);
    expect(fetchClassParents).toHaveBeenCalledTimes(1);
    expect(fetchClassParents).toHaveBeenCalledWith('class-section-real');
    expect(fetchTeacherParents).not.toHaveBeenCalled();
    expect(fetchOrganizationParents).not.toHaveBeenCalled();
  });

  it('awaits email delivery to the tagged class audience and clears the sent draft', async () => {
    fetchClassParents.mockResolvedValue([
      {
        id: 'class-email-p1',
        user_id: 'profile-class-1',
        full_name: 'Class Email Parent One',
        email: 'one@example.com',
      },
      {
        id: 'class-email-p2',
        user_id: 'profile-class-2',
        full_name: 'Class Email Parent Two',
        email: 'two@example.com',
      },
    ]);
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });

    act(() => result.current.setRecipientType('class'));
    act(() => result.current.setSelectedClassId('class-email-section'));
    await waitFor(() => expect(result.current.recipientCount).toBe(2));
    act(() => {
      result.current.setSubject('Class email subject');
      result.current.setBody('Class email body');
    });

    await act(async () => result.current.handleSend());

    expect(sendEmailMessage).toHaveBeenCalledTimes(1);
    expect(sendEmailMessage).toHaveBeenCalledWith({
      subject: 'Class email subject',
      body: 'Class email body',
      // profiles.id, NOT the guardians PK: messages.service.ts validates every
      // id against profiles in the sender's tenant and throws
      // "One or more recipients not found" for the whole batch otherwise.
      recipients: ['profile-class-1', 'profile-class-2'],
    });
    expect(result.current.subject).toBe('');
    expect(result.current.body).toBe('');
    expect(result.current.selectedClassId).toBe('');
  });

  it('preserves the exact individual email selection instead of broadening the audience', async () => {
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });

    act(() => result.current.setRecipientType('individual'));
    await waitFor(() => expect(result.current.recipientCount).toBe(0));
    await waitFor(() => expect((result.current.allParents as unknown[])?.length).toBe(3));
    act(() => result.current.setSelectedRecipients(['p3', 'p1']));
    act(() => {
      result.current.setSubject('Selected parents only');
      result.current.setBody('Private class update');
    });

    await act(async () => result.current.handleSend());

    expect(sendEmailMessage).toHaveBeenCalledTimes(1);
    expect(sendEmailMessage).toHaveBeenCalledWith({
      subject: 'Selected parents only',
      body: 'Private class update',
      recipients: ['profile-p3', 'profile-p1'],
    });
  });

  it('never sends a guardian with no portal account, and says so', async () => {
    // Guardians created by the student import have no linked account, so no
    // profiles row and no inbox. Including their guardians PK would fail
    // profiles validation and roll back the WHOLE send — nobody gets messaged.
    fetchClassParents.mockResolvedValue([
      { id: 'g-linked', user_id: 'profile-linked', full_name: 'Linked', email: 'a@example.com' },
      { id: 'g-orphan', full_name: 'No Account', email: 'b@example.com' },
    ]);
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });

    act(() => result.current.setRecipientType('class'));
    act(() => result.current.setSelectedClassId('class-email-section'));
    await waitFor(() => expect(result.current.recipientCount).toBe(2));
    act(() => {
      result.current.setSubject('Half-addressable');
      result.current.setBody('Body');
    });

    await act(async () => result.current.handleSend());

    expect(sendEmailMessage).toHaveBeenCalledTimes(1);
    expect(sendEmailMessage).toHaveBeenCalledWith({
      subject: 'Half-addressable',
      body: 'Body',
      recipients: ['profile-linked'],
    });
  });

  it('refuses to send when NO selected parent has a portal account', async () => {
    fetchClassParents.mockResolvedValue([
      { id: 'g-orphan-1', full_name: 'No Account One', email: 'a@example.com' },
      { id: 'g-orphan-2', full_name: 'No Account Two', email: 'b@example.com' },
    ]);
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });

    act(() => result.current.setRecipientType('class'));
    act(() => result.current.setSelectedClassId('class-email-section'));
    await waitFor(() => expect(result.current.recipientCount).toBe(2));
    act(() => {
      result.current.setSubject('Nobody reachable');
      result.current.setBody('Body');
    });

    await act(async () => result.current.handleSend());

    // Silently "succeeding" here is the failure mode: the teacher believes the
    // class was messaged.
    expect(sendEmailMessage).not.toHaveBeenCalled();
    expect(result.current.subject).toBe('Nobody reachable');
  });

  it('keeps an email draft intact and reports the delivery error when the mutation rejects', async () => {
    sendEmailMessage.mockRejectedValueOnce(new Error('mail transport unavailable'));
    const { result } = renderHook(() => useTeacherMessagesLogic(), { wrapper });

    await waitFor(() => expect(result.current.recipientCount).toBe(3));
    act(() => {
      result.current.setSubject('Unsent subject');
      result.current.setBody('Unsent body');
    });

    await act(async () => result.current.handleSend());

    expect(sendEmailMessage).toHaveBeenCalledTimes(1);
    expect(result.current.subject).toBe('Unsent subject');
    expect(result.current.body).toBe('Unsent body');
    expect(toastError).toHaveBeenCalledWith('Failed to send message: mail transport unavailable');
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});
