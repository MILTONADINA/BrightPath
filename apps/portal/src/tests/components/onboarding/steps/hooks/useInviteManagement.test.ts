import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

// ── API mocks ─────────────────────────────────────────────────────────────────
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
  },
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
  full_name: 'Jane Doe',
  phone: '+254712345678',
  employee_number: 'STF-001',
  designation: 'Senior Teacher',
  department_id: '00000000-0000-4000-8000-000000000001',
  hire_date: new Date('2025-01-15T00:00:00.000Z'),
} as InviteFormData;

describe('useInviteManagement — staff record mapping', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockResolvedValue({});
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
    // POST /staff refuses a write without an Idempotency-Key intent header.
    const config = staffCall![2] as { headers?: Record<string, string> };
    expect(config?.headers?.['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/);

    expect(body).toEqual({
      fullName: 'Jane Doe',
      email: 'jane@school.edu',
      phone: '+254712345678',
      staffNumber: 'STF-001',
      hireDate: '2025-01-15T00:00:00.000Z',
      role: 'teacher',
      departmentId: '00000000-0000-4000-8000-000000000001',
      designation: 'Senior Teacher',
    });

    // The old, rejected (forbidNonWhitelisted) keys must be gone, and tenant_id
    // must never be sent from the client.
    expect(body).not.toHaveProperty('profileId');
    expect(body).not.toHaveProperty('employee_number');
    expect(body).not.toHaveProperty('department_id');
    expect(body).not.toHaveProperty('qualification');
    expect(body).not.toHaveProperty('hire_date');
    expect(body).not.toHaveProperty('tenant_id');
  });

  it('uses only the server-side staff provisioning invite for staff identities', async () => {
    const { result } = renderHook(() => useInviteManagement('corr-1'));

    act(() => {
      result.current.addInviteFromWizard(baseInvite);
    });

    await act(async () => {
      await result.current.sendInvites();
    });

    // POST /staff provisions the auth identity, profile, staff row and role;
    // layering the custom sign-up invitation onto that identity is invalid.
    expect(mockPost.mock.calls.some((c) => c[0] === '/onboarding/invitations')).toBe(false);
    expect(result.current.invites[0].status).toBe('sent');
  });

  it('marks the invite as failed (not sent) when the staff POST rejects', async () => {
    mockPost.mockImplementation((path: string) => {
      if (path === '/staff') return Promise.reject(new Error('400 Bad Request'));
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
    // A second invitation must never be created if staff provisioning failed.
    expect(mockPost.mock.calls.some((c) => c[0] === '/onboarding/invitations')).toBe(false);
  });

  it('fails closed instead of inventing a hire date when validation is bypassed', async () => {
    const { result } = renderHook(() => useInviteManagement('corr-1'));

    // Simulate a caller that bypassed schema validation and sent no hire date.
    const bypassed: InviteFormData = { ...baseInvite };
    Reflect.deleteProperty(bypassed, 'hire_date');
    act(() => {
      result.current.addInviteFromWizard(bypassed);
    });

    await act(async () => {
      await result.current.sendInvites();
    });

    expect(mockPost).not.toHaveBeenCalled();
    expect(result.current.invites[0].status).toBe('failed');
  });

  it('does not pre-create user_roles via a separate client request', async () => {
    const { result } = renderHook(() => useInviteManagement('corr-1'));

    act(() => {
      result.current.addInviteFromWizard(baseInvite);
    });

    await act(async () => {
      await result.current.sendInvites();
    });

    // The user_roles row is part of the backend /staff transaction.
    expect(mockPost.mock.calls.some((c) => c[0] === '/auth/roles/contexts')).toBe(false);
    expect(result.current.invites[0].status).toBe('sent');
  });

  it('rejects non-staff roles without falling back to the custom invitation route', async () => {
    const { result } = renderHook(() => useInviteManagement('corr-1'));

    act(() => {
      result.current.addInviteFromWizard({ ...baseInvite, role: 'parent' } as InviteFormData);
    });

    await act(async () => {
      await result.current.sendInvites();
    });

    expect(mockPost.mock.calls.some((c) => c[0] === '/staff')).toBe(false);
    expect(mockPost.mock.calls.some((c) => c[0] === '/onboarding/invitations')).toBe(false);
    expect(result.current.invites[0].status).toBe('failed');
  });

  it('retries only failed staff provisioning and never double-invites successful rows', async () => {
    let bobStaffAttempts = 0;
    mockPost.mockImplementation((path: string, payload: { email?: string }) => {
      if (path === '/staff') {
        if (payload.email === 'bob@school.edu') {
          bobStaffAttempts += 1;
          if (bobStaffAttempts === 1) {
            return Promise.reject(new Error('identity provider unavailable'));
          }
        }
        return Promise.resolve({});
      }
      return Promise.resolve({});
    });

    const { result } = renderHook(() => useInviteManagement('corr-1'));
    act(() => {
      result.current.addInviteFromWizard(baseInvite);
    });
    act(() => {
      result.current.addInviteFromWizard({
        ...baseInvite,
        email: 'bob@school.edu',
        full_name: 'Bob Doe',
        employee_number: 'STF-002',
      } as InviteFormData);
    });

    await act(async () => {
      await result.current.sendInvites();
    });
    await waitFor(() => {
      expect(result.current.invites.map((invite) => invite.status)).toEqual([
        'sent',
        'failed',
      ]);
    });

    await act(async () => {
      await result.current.sendInvites();
    });

    const staffEmails = mockPost.mock.calls
      .filter((call) => call[0] === '/staff')
      .map((call) => call[1].email);
    expect(staffEmails.filter((email) => email === 'jane@school.edu')).toHaveLength(1);
    expect(staffEmails.filter((email) => email === 'bob@school.edu')).toHaveLength(2);
    expect(mockPost.mock.calls.some((call) => call[0] === '/onboarding/invitations')).toBe(false);
    expect(result.current.invites.map((invite) => invite.status)).toEqual([
      'sent',
      'sent',
    ]);
  });
});
