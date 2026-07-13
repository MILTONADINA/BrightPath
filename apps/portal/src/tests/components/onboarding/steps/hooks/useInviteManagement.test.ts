import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

// ── API mocks ─────────────────────────────────────────────────────────────────
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

const mockCreateProfile = vi.fn();
vi.mock('@/lib/api/onboarding-reference', () => ({
  createInvitationProfile: (payload: unknown) => mockCreateProfile(payload),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), log: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/lib/analytics', () => ({
  Analytics: { trackInvitesSent: vi.fn().mockResolvedValue(undefined) },
}));

import { useInviteManagement } from '@/components/onboarding/steps/hooks/useInviteManagement';
import type { InviteFormData } from '@/components/onboarding/steps/InviteUserWizard';

const baseInvite: InviteFormData = {
  email: 'jane@school.edu',
  role: 'teacher',
  channel: 'email',
  full_name: 'Jane Doe',
  phone: '+254712345678',
  employee_number: 'STF-001',
  specialization: 'Senior Teacher',
  department: 'Sciences',
  qualification: 'BSc',
  hire_date: new Date('2025-01-15T00:00:00.000Z'),
} as InviteFormData;

describe('useInviteManagement — staff record mapping', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateProfile.mockResolvedValue(undefined);
    // /staff, /onboarding/invitations all succeed by default.
    // backendApi is a raw axios instance whose body lives under `.data`; the
    // source destructures `{ data: result }` and reads result.success.
    mockPost.mockImplementation((path: string) => {
      if (path === '/onboarding/invitations') return Promise.resolve({ data: { success: true } });
      return Promise.resolve({});
    });
  });

  it('POSTs /staff using the CreateStaffDto contract with an ISO hireDate and no non-whitelisted keys', async () => {
    const { result } = renderHook(() => useInviteManagement('corr-1'));

    act(() => {
      result.current.addInviteFromWizard(baseInvite);
    });

    await act(async () => {
      await result.current.sendInvites();
    });

    const staffCall = mockPost.mock.calls.find((c) => c[0] === '/staff');
    expect(staffCall).toBeDefined();
    const body = staffCall![1] as Record<string, unknown>;

    expect(body).toEqual({
      fullName: 'Jane Doe',
      email: 'jane@school.edu',
      phone: '+254712345678',
      staffNumber: 'STF-001',
      hireDate: '2025-01-15T00:00:00.000Z',
      designation: 'Senior Teacher',
    });

    // The old, rejected (forbidNonWhitelisted) keys must be gone, and tenant_id
    // must never be sent from the client.
    expect(body).not.toHaveProperty('profileId');
    expect(body).not.toHaveProperty('employee_number');
    expect(body).not.toHaveProperty('department');
    expect(body).not.toHaveProperty('qualification');
    expect(body).not.toHaveProperty('hire_date');
    expect(body).not.toHaveProperty('tenant_id');
  });

  it('does NOT pre-create the invitation profile client-side (created server-side at acceptance)', async () => {
    const { result } = renderHook(() => useInviteManagement('corr-1'));

    act(() => {
      result.current.addInviteFromWizard(baseInvite);
    });

    await act(async () => {
      await result.current.sendInvites();
    });

    // The invitee's profile is created server-side AT ACCEPTANCE keyed on their
    // real auth user.sub — the old client-side createInvitationProfile pre-create
    // (which the backend guard 403'd) has been removed entirely.
    expect(mockCreateProfile).not.toHaveBeenCalled();

    // The invitation POST carries no tenant_id/school_id (derived from JWT
    // server-side) and the invite is marked sent on success.
    const inviteCall = mockPost.mock.calls.find((c) => c[0] === '/onboarding/invitations');
    expect(inviteCall).toBeDefined();
    const payload = inviteCall![1] as Record<string, unknown>;
    expect(payload).not.toHaveProperty('tenant_id');
    expect(payload).not.toHaveProperty('school_id');
    expect(payload.email).toBe('jane@school.edu');
    expect(payload.display_name).toBe('Jane Doe');
    expect(result.current.invites[0].status).toBe('sent');
  });

  it('marks the invite as failed (not sent) when the staff POST rejects', async () => {
    mockPost.mockImplementation((path: string) => {
      if (path === '/staff') return Promise.reject(new Error('400 Bad Request'));
      if (path === '/onboarding/invitations') return Promise.resolve({ data: { success: true } });
      return Promise.resolve({});
    });

    const { result } = renderHook(() => useInviteManagement('corr-1'));

    act(() => {
      result.current.addInviteFromWizard(baseInvite);
    });

    await act(async () => {
      await result.current.sendInvites();
    });

    await waitFor(() => {
      expect(result.current.invites[0].status).toBe('failed');
    });
    expect(result.current.sentCount).toBe(0);
    // invitation should not be created if the staff step failed
    expect(mockPost.mock.calls.some((c) => c[0] === '/onboarding/invitations')).toBe(false);
  });

  it('falls back to a defaulted ISO hireDate when hire_date is absent', async () => {
    const { result } = renderHook(() => useInviteManagement('corr-1'));

    act(() => {
      result.current.addInviteFromWizard({ ...baseInvite, hire_date: undefined } as InviteFormData);
    });

    await act(async () => {
      await result.current.sendInvites();
    });

    const staffCall = mockPost.mock.calls.find((c) => c[0] === '/staff');
    const body = staffCall![1] as Record<string, unknown>;
    expect(typeof body.hireDate).toBe('string');
    expect(() => new Date(body.hireDate as string).toISOString()).not.toThrow();
  });

  it('does not pre-create user_roles via /auth/roles/contexts (handled server-side at acceptance)', async () => {
    const { result } = renderHook(() => useInviteManagement('corr-1'));

    act(() => {
      result.current.addInviteFromWizard(baseInvite);
    });

    await act(async () => {
      await result.current.sendInvites();
    });

    // The redundant, 400-prone pre-create must be gone. The user_roles row is
    // created server-side at invitation acceptance from invitation.role.
    expect(mockPost.mock.calls.some((c) => c[0] === '/auth/roles/contexts')).toBe(false);
    expect(result.current.invites[0].status).toBe('sent');
  });

  it('does not POST /staff for non-staff roles', async () => {
    const { result } = renderHook(() => useInviteManagement('corr-1'));

    act(() => {
      result.current.addInviteFromWizard({ ...baseInvite, role: 'parent' } as InviteFormData);
    });

    await act(async () => {
      await result.current.sendInvites();
    });

    expect(mockPost.mock.calls.some((c) => c[0] === '/staff')).toBe(false);
  });
});
