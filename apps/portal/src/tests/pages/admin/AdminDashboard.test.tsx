import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/hooks/useSchoolStats', () => ({
  useSchoolStats: () => ({
    data: { totalStudents: 120, totalStaff: 15, totalClasses: 2, pendingInvites: 3 },
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/lib/api/admin', () => ({ fetchAdminRecentActivity: vi.fn().mockResolvedValue([]) }));

vi.mock('date-fns', () => ({ format: () => 'Jan 1, 00:00' }));

vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: ({ title }: any) => <div data-testid="page-header">{title}</div> }));
vi.mock('@/components/dashboard/SetupChecklist', () => ({ SetupChecklist: () => <div data-testid="setup-checklist" /> }));

import AdminDashboard from '@/pages/admin/AdminDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AdminDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AdminDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders page header', () => {
    wrap(<AdminDashboard />);
    expect(screen.getByTestId('page-header')).toBeTruthy();
    expect(screen.getByText('Admin Dashboard')).toBeTruthy();
  });

  it('renders stat cards with data', () => {
    wrap(<AdminDashboard />);
    expect(screen.getByText('Total Students')).toBeTruthy();
    expect(screen.getByText('120')).toBeTruthy();
    expect(screen.getByText('Staff Members')).toBeTruthy();
    expect(screen.getByText('15')).toBeTruthy();
  });

  it('renders setup checklist', () => {
    wrap(<AdminDashboard />);
    expect(screen.getByTestId('setup-checklist')).toBeTruthy();
  });

  it('renders quick actions section', () => {
    wrap(<AdminDashboard />);
    expect(screen.getByText('Quick Actions')).toBeTruthy();
    expect(screen.getByText('Add Student')).toBeTruthy();
    expect(screen.getByText('Invite Staff')).toBeTruthy();
  });
});
