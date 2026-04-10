/**
 * Tests for lib/api/onboarding-reference.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  getCurrentUserForOnboarding,
  getUserOnboardingContext,
  getDepartments,
  getClassSections,
  getImportedStaffWithoutAuth,
  createInvitationProfile,
} from '@/lib/api/onboarding-reference';

describe('api/onboarding-reference', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
  });

  // ---- getCurrentUserForOnboarding ----

  it('getCurrentUserForOnboarding calls GET /auth/me', async () => {
    mockGet.mockResolvedValue({ data: { id: 'user1', email: 'admin@school.ke' } });
    const result = await getCurrentUserForOnboarding();
    expect(mockGet).toHaveBeenCalledWith('/auth/me');
    expect(result).toEqual({ id: 'user1', email: 'admin@school.ke' });
  });

  it('getCurrentUserForOnboarding returns null when not authenticated', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getCurrentUserForOnboarding();
    expect(result).toBeNull();
  });

  // ---- getUserOnboardingContext ----

  it('getUserOnboardingContext calls GET /users/:id/onboarding-context', async () => {
    mockGet.mockResolvedValue({
      data: { tenant_id: 't1', school_id: 's1' },
    });
    const result = await getUserOnboardingContext('user1');
    expect(mockGet).toHaveBeenCalledWith('/users/user1/onboarding-context');
    expect(result.tenant_id).toBe('t1');
    expect(result.school_id).toBe('s1');
  });

  it('getUserOnboardingContext returns null school_id when no school set', async () => {
    mockGet.mockResolvedValue({
      data: { tenant_id: 't2', school_id: null },
    });
    const result = await getUserOnboardingContext('user2');
    expect(result.school_id).toBeNull();
  });

  // ---- getDepartments ----

  it('getDepartments calls GET /onboarding/departments', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'd1', name: 'Sciences' },
        { id: 'd2', name: 'Humanities' },
      ],
    });
    const result = await getDepartments();
    expect(mockGet).toHaveBeenCalledWith('/onboarding/departments');
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Sciences');
  });

  it('getDepartments returns empty array when API returns null', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getDepartments();
    expect(result).toEqual([]);
  });

  // ---- getClassSections ----

  it('getClassSections calls GET /onboarding/class-sections', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'cs1', name: 'Grade 1A' }, { id: 'cs2', name: 'Grade 1B' }],
    });
    const result = await getClassSections();
    expect(mockGet).toHaveBeenCalledWith('/onboarding/class-sections');
    expect(result).toHaveLength(2);
  });

  it('getClassSections returns empty array on null response', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getClassSections();
    expect(result).toEqual([]);
  });

  // ---- getImportedStaffWithoutAuth ----

  it('getImportedStaffWithoutAuth calls GET /onboarding/imported-staff-without-auth', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 's1', full_name: 'Jane Doe', email: 'jane@school.ke', phone: null, role: 'teacher', created_at: '2026-01-01' },
      ],
    });
    const result = await getImportedStaffWithoutAuth();
    expect(mockGet).toHaveBeenCalledWith('/onboarding/imported-staff-without-auth');
    expect(result[0].full_name).toBe('Jane Doe');
  });

  it('getImportedStaffWithoutAuth returns empty array on null', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getImportedStaffWithoutAuth();
    expect(result).toEqual([]);
  });

  // ---- createInvitationProfile ----

  it('createInvitationProfile posts to /onboarding/invitation-profile', async () => {
    const profile = {
      id: 'user1',
      tenant_id: 't1',
      school_id: 's1',
      full_name: 'Jane Doe',
      email: 'jane@school.ke',
      phone: '+254700000000',
      date_of_birth: '1990-05-15',
      gender: 'female',
    };
    await createInvitationProfile(profile);
    expect(mockPost).toHaveBeenCalledWith('/onboarding/invitation-profile', profile);
  });

  it('createInvitationProfile works with minimal required fields', async () => {
    const profile = {
      id: 'user2',
      tenant_id: 't1',
      full_name: 'John Smith',
      email: 'john@school.ke',
    };
    await createInvitationProfile(profile);
    expect(mockPost).toHaveBeenCalledWith('/onboarding/invitation-profile', profile);
  });
});
