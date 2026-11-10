/**
 * FR-015 (BP-UX-PERFORMANCE-SEMANTICS-001) — a principal change clears every
 * user-scoped cache, one case per store. The flush runs on sign-out and on every
 * identity change (useSessionManager), so these cases exercise the same entry
 * point the session manager uses.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/auth/supabase-client', () => ({ supabase: { auth: {} } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: {} }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));
const clearCSRFToken = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/lib/csrf', () => ({ clearCSRFToken }));
const secureClear = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('@/lib/secure-storage', () => ({ secureStorage: { clear: secureClear } }));

import { flushClientSessionData } from '@/contexts/auth-helpers';
import { queryClient } from '@/lib/queryClient';
import { LEGACY_OFFLINE_DB_NAMES } from '@/lib/offline/offline-purge';
import { store } from '@/store';
import { queueAction } from '@/store/slices/offlineSlice';
import { addNotification, setTheme } from '@/store/slices/uiSlice';

describe('FR-015 BP-UX-PERFORMANCE-SEMANTICS-001 principal change clears every user-scoped store', () => {
  beforeEach(() => {
    queryClient.clear();
    sessionStorage.clear();
    localStorage.clear();
    clearCSRFToken.mockClear();
    secureClear.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("FR-015 React Query cache: a previous principal's cached rows are gone", async () => {
    queryClient.setQueryData(['students', 'tenant-a'], [{ id: 'learner-1' }]);
    expect(queryClient.getQueryData(['students', 'tenant-a'])).toBeDefined();

    await flushClientSessionData();

    expect(queryClient.getQueryData(['students', 'tenant-a'])).toBeUndefined();
  });

  it('FR-015 roles cache (sessionStorage): every authContext_roles_* entry is removed', async () => {
    sessionStorage.setItem('authContext_roles_user-a', JSON.stringify({ roles: ['admin'] }));
    sessionStorage.setItem('authContext_roles_user-b', JSON.stringify({ roles: ['teacher'] }));

    await flushClientSessionData();

    expect(sessionStorage.getItem('authContext_roles_user-a')).toBeNull();
    expect(sessionStorage.getItem('authContext_roles_user-b')).toBeNull();
  });

  it('FR-015 per-session identifiers: analytics session id and impersonation state are removed', async () => {
    sessionStorage.setItem('analytics_session_id', 'sess-1');
    sessionStorage.setItem('impersonation_token', 'tok');
    sessionStorage.setItem('impersonation_session_id', 'imp-1');
    sessionStorage.setItem('original_user_id', 'user-a');

    await flushClientSessionData();

    expect(sessionStorage.getItem('analytics_session_id')).toBeNull();
    expect(sessionStorage.getItem('impersonation_token')).toBeNull();
    expect(sessionStorage.getItem('impersonation_session_id')).toBeNull();
    expect(sessionStorage.getItem('original_user_id')).toBeNull();
  });

  it('FR-015 secure session store: session_* entries are cleared', async () => {
    await flushClientSessionData();
    expect(secureClear).toHaveBeenCalledWith('session_');
  });

  it('FR-015 onboarding drafts (localStorage): every onboarding_draft_* key is removed', async () => {
    localStorage.setItem('onboarding_draft_user-a_admin', '{}');
    localStorage.setItem('onboarding_draft_user-b_teacher', '{}');
    localStorage.setItem('theme-preference', 'dark');

    await flushClientSessionData();

    expect(localStorage.getItem('onboarding_draft_user-a_admin')).toBeNull();
    expect(localStorage.getItem('onboarding_draft_user-b_teacher')).toBeNull();
    expect(localStorage.getItem('theme-preference')).toBe('dark');
  });

  it('FR-015 IndexedDB and SW-approved offline stores: every legacy offline database is deleted', async () => {
    const deleted: string[] = [];
    vi.stubGlobal('indexedDB', {
      deleteDatabase: (name: string) => {
        deleted.push(name);
        const request: { onsuccess?: () => void } = {};
        setTimeout(() => request.onsuccess?.(), 0);
        return request;
      },
    });

    await flushClientSessionData();

    expect([...deleted].sort()).toEqual([...LEGACY_OFFLINE_DB_NAMES].sort());
  });

  it("FR-015 CSRF token: the previous principal's token is cleared", async () => {
    await flushClientSessionData();
    expect(clearCSRFToken).toHaveBeenCalledTimes(1);
  });

  it("FR-015 in-memory Redux offline queue: a previous principal's queued payloads are dropped", async () => {
    store.dispatch(queueAction({ type: 'attendance.commit', payload: { classId: 'c-a' } }));
    expect(store.getState().offline.queue).toHaveLength(1);

    await flushClientSessionData();

    expect(store.getState().offline.queue).toEqual([]);
  });

  it("FR-015 in-memory Redux UI notifications: a previous principal's messages are dropped, the device theme is kept", async () => {
    store.dispatch(addNotification({ type: 'success', message: 'Saved for learner A' }));
    store.dispatch(setTheme('dark'));
    expect(store.getState().ui.notifications).toHaveLength(1);

    await flushClientSessionData();

    expect(store.getState().ui.notifications).toEqual([]);
    expect(store.getState().ui.theme).toBe('dark');
  });
});
