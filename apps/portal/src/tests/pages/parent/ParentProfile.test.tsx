import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const profileApi = vi.hoisted(() => ({ getProfile: vi.fn(), getPreferences: vi.fn() }));
vi.mock('@/lib/api/student-portal', () => ({ studentPortalService: {
  getParentProfile: profileApi.getProfile, getNotificationPreferences: profileApi.getPreferences,
  updateParentProfile: vi.fn(), upsertNotificationPreferences: vi.fn(),
} }));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/pages/parent/ProfileContactCard', () => ({
  ProfileContactCard: (props: any) => <div data-testid="ProfileContactCard">{props.children || 'ProfileContactCard'}</div>
}));

vi.mock('@/pages/parent/ProfileConsentCard', () => ({
  ProfileConsentCard: (props: any) => <div data-testid="ProfileConsentCard">{props.children || 'ProfileConsentCard'}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ error }: any) => <div data-testid="errorstate">{error.message}</div> }));

import ParentProfile from '@/pages/parent/ParentProfile';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ParentProfile', () => {
  beforeEach(() => {
    profileApi.getProfile.mockResolvedValue({ full_name: 'Parent', email: 'p@test', phone: '1' });
    profileApi.getPreferences.mockResolvedValue({ email_enabled: true, sms_enabled: true });
  });
  it('loads the signed-in parent\'s profile and preferences, then shows the contact and consent forms', async () => {
    profileApi.getProfile.mockClear();
    profileApi.getPreferences.mockClear();
    wrap(<ParentProfile />);
    expect(await screen.findByTestId('ProfileContactCard')).toBeInTheDocument();
    expect(screen.getByTestId('ProfileConsentCard')).toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).not.toBeInTheDocument();
    expect(profileApi.getProfile).toHaveBeenCalledWith('u1');
    expect(profileApi.getPreferences).toHaveBeenCalledWith('u1');
  });

  it.each([
    ['profile', profileApi.getProfile],
    ['preferences', profileApi.getPreferences],
  ])('hides both save forms when %s fail, so defaults cannot persist', async (_name, failingRead) => {
    failingRead.mockRejectedValueOnce(new Error('parent settings offline'));
    wrap(<ParentProfile />);
    expect(await screen.findByTestId('errorstate')).toHaveTextContent('parent settings offline');
    expect(screen.queryByTestId('ProfileConsentCard')).not.toBeInTheDocument();
    expect(screen.queryByTestId('ProfileContactCard')).not.toBeInTheDocument();
  });
});
