import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

interface AuthShape {
  user: { id: string; email: string } | null;
  profile: { id: string; tenant_id: string | null } | null;
  roles: Array<{ role: string }>;
  signOut: () => Promise<void>;
}

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  fetchIncompleteOnboardingState: vi.fn(),
  auth: null as unknown,
  projection: { status: 'loading' },
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mocks.navigate };
});
vi.mock('@/lib/api/settings', () => ({ fetchIncompleteOnboardingState: mocks.fetchIncompleteOnboardingState }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => mocks.projection,
}));

import SetupRequired from '@/pages/SetupRequired';

const setAuth = (a: AuthShape) => {
  mocks.auth = a;
};

describe('SetupRequired', () => {
  beforeEach(() => {
    mocks.navigate.mockReset();
    mocks.fetchIncompleteOnboardingState.mockReset();
  });

  it('redirects a user who already has a tenant and roles to the admin dashboard without reading onboarding state', async () => {
    setAuth({ user: { id: 'u1', email: 'a@b.co' }, profile: { id: 'u1', tenant_id: 't1' }, roles: [{ role: 'admin' }], signOut: vi.fn() });
    render(<SetupRequired />);
    expect(screen.getByText('Checking Account Status...')).toBeInTheDocument();
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/admin/dashboard', { replace: true }));
    expect(mocks.fetchIncompleteOnboardingState).not.toHaveBeenCalled();
  });

  it('resumes incomplete onboarding at signup with the encoded email', async () => {
    mocks.fetchIncompleteOnboardingState.mockResolvedValue({ step: 2 });
    setAuth({ user: { id: 'u2', email: 'head+1@school.ke' }, profile: { id: 'u2', tenant_id: null }, roles: [], signOut: vi.fn() });
    render(<SetupRequired />);
    expect(await screen.findByText('Resuming Onboarding...')).toBeInTheDocument();
    expect(mocks.navigate).toHaveBeenCalledWith('/school-admin/signup?email=head%2B1%40school.ke', { replace: true });
  });

  it('offers setup recovery when there is no tenant and no onboarding state', async () => {
    mocks.fetchIncompleteOnboardingState.mockResolvedValue(null);
    setAuth({ user: { id: 'u3', email: 'x@y.ke' }, profile: { id: 'u3', tenant_id: null }, roles: [], signOut: vi.fn() });
    render(<SetupRequired />);
    expect(await screen.findByText('Complete Your School Setup')).toBeInTheDocument();
    expect(screen.getByText('x@y.ke')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Complete School Setup' }));
    expect(mocks.navigate).toHaveBeenCalledWith('/school-admin/signup?email=x%40y.ke', { replace: true });
  });

  it('signs out and returns to /auth from the recovery screen', async () => {
    const signOut = vi.fn().mockResolvedValue(undefined);
    mocks.fetchIncompleteOnboardingState.mockResolvedValue(null);
    setAuth({ user: { id: 'u3', email: 'x@y.ke' }, profile: { id: 'u3', tenant_id: null }, roles: [], signOut });
    render(<SetupRequired />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign Out' }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/auth'));
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
