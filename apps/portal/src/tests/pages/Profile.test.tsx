/**
 * Tests for Profile page
 * Note: Profile page imports heavy modules. We test by mocking at component level.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { updateUserProfile } from '@/lib/api/settings';
import { getUserIdentity } from '@/lib/auth/usernameAuth';

// Mock ALL heavy import chains before the component import
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));

vi.mock('sonner', () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children, ...p }: any) => <a {...p}>{children}</a>,
}));

// Stable, memoized auth value — mirrors react-context behaviour where `user`
// and `profile` keep the SAME reference across renders. Returning fresh object
// literals here would make the component's `useEffect(..., [profile, user])`
// fire every render → setState → re-render → infinite loop.
const { authValue } = vi.hoisted(() => ({
  authValue: {
    user: { id: 'u1' },
    profile: {
      id: 'p1',
      tenant_id: 't1',
      school_id: 's1',
      full_name: 'John Doe',
      email: 'john@example.com',
      phone: '+254712345678',
      created_at: '2024-01-15T00:00:00Z',
    },
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => authValue,
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/api/settings', () => ({
  updateUserProfile: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/lib/auth/usernameAuth', () => ({
  getUserIdentity: vi.fn().mockResolvedValue({ username: 'johndoe' }),
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>,
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/config', () => ({
  getConfig: () => ({ apiUrl: '/api/v1', environment: 'test' }),
}));

import Profile from '@/pages/Profile';

describe('Profile page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getUserIdentity).mockResolvedValue({ username: 'johndoe' } as any);
  });

  it('renders without crash', () => {
    render(<Profile />);
    expect(screen.getByText('My Profile')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<Profile />);
    expect(screen.getByText('Manage your personal information and account settings')).toBeInTheDocument();
  });

  it('shows Account Information section', () => {
    render(<Profile />);
    expect(screen.getByText('Account Information')).toBeInTheDocument();
  });

  it('shows Personal Information section', () => {
    render(<Profile />);
    expect(screen.getByText('Personal Information')).toBeInTheDocument();
  });

  it('shows form fields', () => {
    render(<Profile />);
    expect(screen.getByLabelText('Full Name *')).toBeInTheDocument();
    expect(screen.getByLabelText('Phone Number')).toBeInTheDocument();
  });

  it('renders email as read-only (cannot be changed via profile PATCH)', () => {
    render(<Profile />);
    const emailInput = screen.getByLabelText('Email Address') as HTMLInputElement;
    expect(emailInput).toBeDisabled();
  });

  it('does NOT render non-persistable Date of Birth / Bio fields', () => {
    render(<Profile />);
    expect(screen.queryByLabelText('Date of Birth')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Bio (Optional)')).not.toBeInTheDocument();
  });

  it('saves only whitelisted fields (full_name, phone) — never email/date_of_birth/bio', async () => {
    render(<Profile />);
    fireEvent.click(screen.getByText('Save Changes'));
    await waitFor(() => expect(updateUserProfile).toHaveBeenCalledTimes(1));
    const payload = (updateUserProfile as unknown as ReturnType<typeof vi.fn>).mock
      .calls[0][0] as Record<string, unknown>;
    expect(payload).toEqual({ full_name: 'John Doe', phone: '+254712345678' });
    expect(payload).not.toHaveProperty('email');
    expect(payload).not.toHaveProperty('date_of_birth');
    expect(payload).not.toHaveProperty('bio');
  });

  it('shows Save Changes button', () => {
    render(<Profile />);
    expect(screen.getByText('Save Changes')).toBeInTheDocument();
  });

  it('shows Change Password button', () => {
    render(<Profile />);
    expect(screen.getByText('Change Password')).toBeInTheDocument();
  });

  it('shows login methods section', () => {
    render(<Profile />);
    expect(screen.getByText('Login Methods')).toBeInTheDocument();
    expect(screen.getByText('Username + Password')).toBeInTheDocument();
  });

  it('populates form with profile data', () => {
    render(<Profile />);
    const nameInput = screen.getByLabelText('Full Name *') as HTMLInputElement;
    expect(nameInput.value).toBe('John Doe');
  });

  it('renders a retryable error when the username read fails', async () => {
    vi.mocked(getUserIdentity).mockRejectedValueOnce(
      new Error('identity unavailable'),
    );
    render(<Profile />);

    expect(await screen.findByText('Username unavailable')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    await waitFor(() => {
      expect(screen.getByDisplayValue('johndoe')).toBeInTheDocument();
    });
    expect(getUserIdentity).toHaveBeenCalledTimes(2);
  });
});
