import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardPage from '@/pages/Dashboard';
import AdminDashboard from '@/pages/AdminDashboard';
import OwnerOnboarding from '@/pages/OwnerOnboarding';

const state = vi.hoisted(() => ({
  home: '/admin/dashboard', platform: false, allow: true, loading: false, capabilityLoading: false,
  denied: '' as string, userId: 'person-a' as string,
  profile: { tenant_id: 'tenant-a', organization_id: 'school-a' as string | null, school_id: null as string | null },
  read: vi.fn(async () => ({ data: {} })), navigate: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  isLoading: state.loading, profile: state.profile, user: { id: state.userId }, roles: [],
  hasRole: (role: string) => role === 'platform_admin' && state.platform,
}) }));
vi.mock('@/hooks/useCapabilities', () => ({ useCapabilities: () => ({
  getHomeRoute: () => state.home, canAccessRoute: (path: string) => state.allow && path !== state.denied,
  isCapabilityLoading: state.capabilityLoading,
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
  state.capabilityLoading = false; state.denied = ''; state.userId = 'person-a';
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
  it('never calls school reads for a platform operator', async () => {
    state.platform = true;
    render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    await act(async () => { await Promise.resolve(); });
    expect(state.navigate).toHaveBeenCalledWith('/platform-admin', { replace: true });
    expect(screen.queryByRole('heading', { name: 'Your school dashboard' })).not.toBeInTheDocument();
    expect(state.read).not.toHaveBeenCalled();
  });
  it('does not widen release admission or replace the released admin route', () => {
    vi.stubEnv('MODE', 'production');
    const page = render(<MemoryRouter><DashboardPage /></MemoryRouter>);
    expect(state.navigate).toHaveBeenCalledWith('/admin/dashboard', { replace: true });
    expect(screen.queryByText('First-school setup is not available yet in this release.')).not.toBeInTheDocument();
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
  it('keeps the existing setup wizard in a release build', async () => {
    vi.stubEnv('MODE', 'production');
    render(<MemoryRouter><OwnerOnboarding /></MemoryRouter>);
    expect(screen.queryByRole('heading', { name: 'School setup checklist' })).not.toBeInTheDocument();
    expect(screen.queryByText('First-school setup is not available yet in this release.')).not.toBeInTheDocument();
    expect(state.read).not.toHaveBeenCalled();
  });
  it('refuses a missing tenant without sending a read', () => {
    state.profile.tenant_id = '';
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect(screen.getByText(/current school access could not be verified/)).toBeInTheDocument();
    expect(state.read).not.toHaveBeenCalled();
  });
  it('refuses a missing person without sending a read', () => {
    state.userId = '';
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect(screen.getByText(/current school access could not be verified/)).toBeInTheDocument();
    expect(state.read).not.toHaveBeenCalled();
  });
  it('takes the school from school_id when the profile has no organization_id', async () => {
    state.profile.organization_id = null;
    state.profile.school_id = 'school-b';
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Your school dashboard' })).toBeInTheDocument();
  });
  for (const stage of ['loading', 'capabilityLoading'] as const) {
    it(`waits for ${stage} before deciding access or reading anything`, () => {
      state[stage] = true;
      render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
      expect(screen.getByRole('status')).toHaveTextContent('Checking school access…');
      expect(state.read).not.toHaveBeenCalled();
    });
  }
  it('offers only the destinations the caller may open, and says why for the rest', async () => {
    state.denied = '/admin/school-settings';
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'School setup checklist' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Review school details' })).not.toBeInTheDocument();
    expect(screen.getByText('Review school details: your current access does not include this.')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Add your first learners' }).length).toBeGreaterThan(0);
  });
});
