import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardPage from '@/pages/Dashboard';
import AdminDashboard from '@/pages/AdminDashboard';
import OwnerOnboarding from '@/pages/OwnerOnboarding';

const state = vi.hoisted(() => ({
  home: '/admin/dashboard', platform: false, allow: true, loading: false,
  profile: { tenant_id: 'tenant-a', organization_id: 'school-a', school_id: null },
  read: vi.fn(async () => ({ data: {} })), navigate: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  isLoading: state.loading, profile: state.profile, user: { id: 'person-a' }, roles: [],
  hasRole: (role: string) => role === 'platform_admin' && state.platform,
}) }));
vi.mock('@/hooks/useCapabilities', () => ({ useCapabilities: () => ({
  getHomeRoute: () => state.home, canAccessRoute: () => state.allow, isCapabilityLoading: false,
}) }));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ isLoading: false }) }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.read } }));
vi.mock('@/components/onboarding/OnboardingFlow', () => ({ OnboardingFlow: () => <p>Legacy wizard</p> }));
vi.mock('@/components/onboarding/PlanStepAdapter', () => ({ PlanStepAdapter: () => <p>Legacy billing notice</p> }));
vi.mock('react-router-dom', async () => ({
  ...await vi.importActual<typeof import('react-router-dom')>('react-router-dom'), useNavigate: () => state.navigate,
}));

beforeEach(() => {
  state.home = '/admin/dashboard'; state.platform = false; state.allow = true; state.loading = false;
  state.profile = { tenant_id: 'tenant-a', organization_id: 'school-a', school_id: null };
  state.read.mockClear(); state.navigate.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe('practice first-school landing without release admission', () => {
  it('mounts the candidate from the existing dashboard entry instead of returning to the legacy admin page', async () => {
    render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Your school dashboard' })).toBeInTheDocument();
    expect(state.navigate).not.toHaveBeenCalled();
    expect(state.read).toHaveBeenCalled();
  });
  it('never calls school reads for a platform operator', () => {
    state.platform = true;
    render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    expect(state.navigate).toHaveBeenCalledWith('/platform-admin', { replace: true });
    expect(state.read).not.toHaveBeenCalled();
  });
  it('does not widen release admission or replace the released admin route', () => {
    vi.stubEnv('MODE', 'production');
    const page = render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    expect(state.navigate).toHaveBeenCalledWith('/admin/dashboard', { replace: true });
    expect(state.read).not.toHaveBeenCalled();
    page.unmount();
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect(screen.getByText('First-school setup is not available yet in this release.')).toBeInTheDocument();
    expect(state.read).not.toHaveBeenCalled();
  });
  it('gives an explicit terminal answer when no dashboard destination exists', () => {
    state.home = '/dashboard';
    render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    expect(screen.getByText(/No dashboard destination is available/)).toBeInTheDocument();
    expect(screen.queryByText(/Redirecting|Loading\.\.\./)).not.toBeInTheDocument();
    expect(state.read).not.toHaveBeenCalled();
  });
  it('uses the optional checklist on the practice setup page instead of claiming the school is ready', async () => {
    render(<MemoryRouter><OwnerOnboarding /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'School setup checklist' })).toBeInTheDocument();
    expect(screen.queryByText('Legacy wizard')).not.toBeInTheDocument();
  });
  it('refuses missing scope without sending a read', () => {
    state.profile.organization_id = '';
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect(screen.getByText(/current school access could not be verified/)).toBeInTheDocument();
    expect(state.read).not.toHaveBeenCalled();
  });
  it('respects capability refusal without sending a read', () => {
    state.allow = false;
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect(screen.getByText(/dashboard is not available for your current access/)).toBeInTheDocument();
    expect(state.read).not.toHaveBeenCalled();
  });
});
