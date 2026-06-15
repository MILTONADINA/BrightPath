/**
 * Drift regression — parent self-service profile + notification-preference reads.
 *
 * Before the fix the parent ProfilePage never pre-populated: the api-client read
 * its own profile/preferences from routes that DO NOT exist on the backend —
 *   student-portal/communication.ts:  GET /users/profile/:id
 *                                     GET /users/profile/:id/notification-preferences
 *   parent/dashboard.ts:              GET /users/:id/profile
 *                                     GET /users/:id/notification-preferences
 * all of which 404. These are self-reads, so the canonical routes are
 *   GET /users/me/profile                     (already existed)
 *   GET /users/me/notification-preferences    (added with this fix)
 * The backend derives the caller from the JWT, so no id is ever sent in the path.
 * This test locks every caller onto the `/users/me/*` routes so the drift cannot
 * regress.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
// Importing communication.ts augments the shared studentPortalService (core).
import { studentPortalService } from '@/lib/api/student-portal/core';
import '@/lib/api/student-portal/communication';
import {
  fetchParentProfile,
  fetchNotificationPreferences,
} from '@/lib/api/parent/dashboard';

const mockGet = backendApi.get as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  mockGet.mockReset();
  mockGet.mockResolvedValue({ data: null });
});

describe('student-portal/communication self-service reads hit /users/me/*', () => {
  it('getParentProfile reads /users/me/profile (never a path id)', async () => {
    await studentPortalService.getParentProfile('EVIL-OTHER-USER');
    expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
  });

  it('getNotificationPreferences reads /users/me/notification-preferences', async () => {
    await studentPortalService.getNotificationPreferences('EVIL-OTHER-USER');
    expect(mockGet).toHaveBeenCalledWith(
      '/users/me/notification-preferences',
    );
  });
});

describe('parent/dashboard self-service reads hit /users/me/*', () => {
  it('fetchParentProfile reads /users/me/profile (never a path id)', async () => {
    await fetchParentProfile('EVIL-OTHER-USER');
    expect(mockGet).toHaveBeenCalledWith('/users/me/profile');
  });

  it('fetchNotificationPreferences reads /users/me/notification-preferences', async () => {
    await fetchNotificationPreferences('EVIL-OTHER-USER');
    expect(mockGet).toHaveBeenCalledWith(
      '/users/me/notification-preferences',
    );
  });
});
