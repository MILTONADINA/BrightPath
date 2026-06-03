/**
 * Tests for Profile page
 * Note: Profile page imports heavy modules. We test by mocking at component level.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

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
    expect(screen.getByLabelText('Date of Birth')).toBeInTheDocument();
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
});
