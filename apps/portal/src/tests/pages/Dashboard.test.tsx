/**
 * Tests for Dashboard page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

let mockAuthLoading = false;
let mockRoles: Array<{ role: string }> = [];
let mockHasRole = vi.fn((_r: string) => false);
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    isLoading: mockAuthLoading,
    roles: mockRoles,
    hasRole: mockHasRole,
  }),
}));

let mockEntitlementsLoading = false;
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({ isLoading: mockEntitlementsLoading }),
}));

let mockGetHomeRoute = vi.fn((): string | null => '/admin/dashboard');
vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({ getHomeRoute: mockGetHomeRoute }),
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner">Loading...</div>,
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

let mockNonRelease = false;
vi.mock('@/routes/release-profile-routes', () => ({
  isNonReleaseBuildMode: () => mockNonRelease,
}));
vi.mock('@/pages/AdminDashboard', () => ({
  default: () => <p>first-school page</p>,
}));

import DashboardPage from '@/pages/Dashboard';

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNonRelease = false;
    mockAuthLoading = false;
    mockEntitlementsLoading = false;
    mockRoles = [{ role: 'admin' }];
    mockHasRole = vi.fn((_r: string) => false);
    mockGetHomeRoute = vi.fn((): string | null => '/admin/dashboard');
  });

  it('shows loading spinner when auth is loading', () => {
    mockAuthLoading = true;
    render(<DashboardPage />);
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('shows loading spinner when entitlements are loading', () => {
    mockEntitlementsLoading = true;
    render(<DashboardPage />);
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('redirects platform_admin to /platform-admin', async () => {
    mockHasRole = vi.fn((r: string) => r === 'platform_admin');
    mockRoles = [{ role: 'platform_admin' }];
    render(<DashboardPage />);
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/platform-admin', { replace: true });
    });
  });

  it('navigates to home route when loaded', async () => {
    mockGetHomeRoute.mockReturnValue('/admin/dashboard');
    render(<DashboardPage />);
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/admin/dashboard', { replace: true });
    });
  });

  // Feature 41 FR-015: a development or test build shows the first-school page here.
  it('shows the first-school page instead of redirecting to the administrator route', () => {
    mockNonRelease = true;
    render(<DashboardPage />);
    expect(screen.getByText('first-school page')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('does not navigate when homeRoute is /dashboard', async () => {
    mockGetHomeRoute.mockReturnValue('/dashboard');
    render(<DashboardPage />);
    // Should show fallback UI
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('renders fallback dashboard with role info', () => {
    mockGetHomeRoute.mockReturnValue('/dashboard');
    mockRoles = [{ role: 'teacher' }];
    render(<DashboardPage />);
    // A missing destination is a terminal explanation, not a welcome or a pending redirect.
    expect(screen.getByText(/No dashboard destination is available for your current access/i)).toBeInTheDocument();
    expect(screen.getByText(/teacher/i)).toBeInTheDocument();
  });

  it('does not navigate when homeRoute is null', () => {
    mockGetHomeRoute.mockReturnValue(null);
    render(<DashboardPage />);
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
