/**
 * Tests for useSchoolSettingsProfile — the School Settings -> Profile tab hook.
 *
 * Regression guard for the broken "Save" path:
 *  - the mutation key must be `schoolId` (not `id`) so the PATCH URL carries a
 *    real UUID instead of /organization/schools/undefined;
 *  - the body must use a TOP-LEVEL `motto` (UpdateOrgSchoolDto field), not a
 *    nested `settings` object which forbidNonWhitelisted would 400 on;
 *  - a missing school_id short-circuits with a toast instead of issuing a PATCH
 *    to a non-UUID path (ParseUUIDPipe would 400).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const updateSchoolProfile = vi.fn().mockResolvedValue(undefined);
const schoolProfileRef: { current: Record<string, unknown> | undefined } = {
  current: undefined,
};
const authProfileRef: { current: Record<string, unknown> | undefined } = {
  current: { id: 'u1', tenant_id: 'ten1', school_id: 'sch-uuid-1' },
};

vi.mock('@/hooks/useAdmin', () => ({
  useSchoolProfile: () => ({ data: schoolProfileRef.current, isLoading: false }),
  useUpdateSchoolProfile: () => ({
    mutateAsync: updateSchoolProfile,
    isPending: false,
  }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: authProfileRef.current }),
}));

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({
  toast: {
    success: (...a: unknown[]) => toastSuccess(...a),
    error: (...a: unknown[]) => toastError(...a),
  },
}));

import { useSchoolSettingsProfile } from '@/pages/admin/hooks/useSchoolSettingsProfile';

describe('useSchoolSettingsProfile — handleSaveProfile', () => {
  beforeEach(() => {
    updateSchoolProfile.mockClear().mockResolvedValue(undefined);
    toastSuccess.mockClear();
    toastError.mockClear();
    schoolProfileRef.current = undefined;
    authProfileRef.current = { id: 'u1', tenant_id: 'ten1', school_id: 'sch-uuid-1' };
  });

  it('hydrates the form from the /basic read using top-level city and motto', () => {
    schoolProfileRef.current = {
      id: 'sch-uuid-1',
      name: 'Bright Academy',
      type: 'Secondary',
      city: 'Nairobi',
      code: 'BA-01',
      motto: 'Knowledge is power',
    };
    const { result } = renderHook(() => useSchoolSettingsProfile());
    expect(result.current.profileForm).toMatchObject({
      name: 'Bright Academy',
      type: 'Secondary',
      region: 'Nairobi',
      code: 'BA-01',
      motto: 'Knowledge is power',
    });
  });

  it('calls the mutation with schoolId (not id) and a top-level motto', async () => {
    const { result } = renderHook(() => useSchoolSettingsProfile());

    act(() => {
      result.current.setProfileForm({
        name: 'Bright Academy',
        type: 'Secondary',
        region: 'Nairobi',
        address: '123 Main St',
        phone: '0700000000',
        email: 'info@bright.test',
        code: 'BA-01',
        website: 'https://bright.test',
        motto: 'Knowledge is power',
      });
    });

    await act(async () => {
      await result.current.handleSaveProfile();
    });

    expect(updateSchoolProfile).toHaveBeenCalledTimes(1);
    const arg = updateSchoolProfile.mock.calls[0][0];
    expect(arg).toHaveProperty('schoolId', 'sch-uuid-1');
    expect(arg).not.toHaveProperty('id');
    // Body matches UpdateOrgSchoolDto: top-level city + motto, no nested settings.
    expect(arg.data).toMatchObject({
      name: 'Bright Academy',
      type: 'Secondary',
      city: 'Nairobi',
      motto: 'Knowledge is power',
    });
    expect(arg.data).not.toHaveProperty('settings');
    expect(arg.data).not.toHaveProperty('region');
    expect(toastSuccess).toHaveBeenCalledWith('School profile updated');
  });

  it('strips empty-string optional fields (e.g. email) so the DTO does not 400', async () => {
    const { result } = renderHook(() => useSchoolSettingsProfile());

    act(() => {
      result.current.setProfileForm({
        name: 'Bright Academy',
        type: 'Secondary',
        region: 'Nairobi',
        address: '',
        phone: '',
        email: '',
        code: 'BA-01',
        website: '',
        motto: '',
      });
    });

    await act(async () => {
      await result.current.handleSaveProfile();
    });

    const { data } = updateSchoolProfile.mock.calls[0][0];
    // Empty strings must be dropped, not sent — @IsEmail('') would 400.
    expect(data).not.toHaveProperty('email');
    expect(data).not.toHaveProperty('address');
    expect(data).not.toHaveProperty('phone');
    expect(data).not.toHaveProperty('website');
    expect(data).not.toHaveProperty('motto');
    // Non-empty fields survive.
    expect(data).toMatchObject({ name: 'Bright Academy', city: 'Nairobi', code: 'BA-01' });
    expect(toastSuccess).toHaveBeenCalledWith('School profile updated');
  });

  it('short-circuits with an error toast and issues no PATCH when school_id is missing', async () => {
    authProfileRef.current = { id: 'u1', tenant_id: 'ten1' };
    const { result } = renderHook(() => useSchoolSettingsProfile());

    await act(async () => {
      await result.current.handleSaveProfile();
    });

    expect(updateSchoolProfile).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      'No school is associated with your account',
    );
  });

  it('surfaces a failure toast when the mutation rejects', async () => {
    updateSchoolProfile.mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useSchoolSettingsProfile());

    await act(async () => {
      await result.current.handleSaveProfile();
    });

    expect(toastError).toHaveBeenCalledWith('Failed to save profile');
  });
});
