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

  // ---- getDepartments ----

  it('getDepartments calls GET /imports/staff/departments and synthesizes id from name', async () => {
    mockGet.mockResolvedValue({
      data: [{ name: 'Sciences' }, { name: 'Humanities' }],
    });
    const result = await getDepartments();
    expect(mockGet).toHaveBeenCalledWith('/imports/staff/departments');
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'Sciences', name: 'Sciences' });
  });

  it('getDepartments returns empty array when API returns null', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getDepartments();
    expect(result).toEqual([]);
  });

  // ---- getClassSections ----

  it('getClassSections calls GET /imports/staff/classes and synthesizes id from name', async () => {
    mockGet.mockResolvedValue({
      data: [
        { name: 'Grade 1A', program: { name: 'STEM' } },
        { name: 'Grade 1B', program: null },
      ],
    });
    const result = await getClassSections();
    expect(mockGet).toHaveBeenCalledWith('/imports/staff/classes');
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'Grade 1A', name: 'Grade 1A' });
  });

  it('getClassSections returns empty array on null response', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getClassSections();
    expect(result).toEqual([]);
  });

  // ---- getImportedStaffWithoutAuth ----

  it('getImportedStaffWithoutAuth calls GET /imports/staff/imported-without-auth', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 's1',
          full_name: 'Jane Doe',
          email: 'jane@school.ke',
          phone: null,
          role: 'staff',
          created_at: '2026-01-01',
        },
      ],
    });
    const result = await getImportedStaffWithoutAuth();
    expect(mockGet).toHaveBeenCalledWith('/imports/staff/imported-without-auth');
    expect(result[0].full_name).toBe('Jane Doe');
  });

  it('getImportedStaffWithoutAuth returns empty array on null', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await getImportedStaffWithoutAuth();
    expect(result).toEqual([]);
  });

  // ---- createInvitationProfile ----

  it('createInvitationProfile posts to /onboarding/invitation-profile without tenant_id', async () => {
    const profile = {
      id: 'user1',
      school_id: 's1',
      full_name: 'Jane Doe',
      email: 'jane@school.ke',
      phone: '+254700000000',
      date_of_birth: '1990-05-15',
      gender: 'female',
    };
    await createInvitationProfile(profile);
    expect(mockPost).toHaveBeenCalledWith(
      '/onboarding/invitation-profile',
      profile
    );
  });

  it('createInvitationProfile works with minimal required fields', async () => {
    const profile = {
      id: 'user2',
      full_name: 'John Smith',
      email: 'john@school.ke',
    };
    await createInvitationProfile(profile);
    expect(mockPost).toHaveBeenCalledWith(
      '/onboarding/invitation-profile',
      profile
    );
  });
});
