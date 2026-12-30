import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({ fetchOrgSchoolsWithCounts: vi.fn(), navigate: vi.fn() }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));
vi.mock('@/lib/api/settings', () => ({ fetchOrgSchoolsWithCounts: mocks.fetchOrgSchoolsWithCounts }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mocks.navigate };
});

import OrgAdminDashboard from '@/pages/org/OrgAdminDashboard';

const renderPage = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><OrgAdminDashboard /></QueryClientProvider>);
};
const statValue = (title: string) => screen.getByText(title).parentElement?.nextElementSibling?.textContent;

describe('OrgAdminDashboard', () => {
  beforeEach(() => {
    mocks.fetchOrgSchoolsWithCounts.mockReset();
    mocks.navigate.mockReset();
  });

  it('shows the loading status while the school list is fetched', () => {
    mocks.fetchOrgSchoolsWithCounts.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByRole('status', { name: 'Loading...' })).toBeInTheDocument();
    expect(mocks.fetchOrgSchoolsWithCounts).toHaveBeenCalledTimes(1);
  });

  it('shows the organization load failure message when the read fails', async () => {
    mocks.fetchOrgSchoolsWithCounts.mockRejectedValue(new Error('down'));
    renderPage();
    expect(await screen.findByText('Failed to load organization data. Please try again.')).toBeInTheDocument();
  });

  it('shows the empty-network message when the organization has no schools', async () => {
    mocks.fetchOrgSchoolsWithCounts.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('No schools in this organization yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Your First School' }));
    expect(mocks.navigate).toHaveBeenCalledWith('/owner/schools');
  });

  it('aggregates school counts and lists each school with its status', async () => {
    mocks.fetchOrgSchoolsWithCounts.mockResolvedValue([
      { id: 's1', name: 'Hillside Primary', student_count: 300, staff_count: 20, status: 'active' },
      { id: 's2', name: 'Lakeview Academy', student_count: 101, staff_count: 9, status: 'suspended' },
    ]);
    renderPage();
    expect(await screen.findByText('Hillside Primary')).toBeInTheDocument();
    expect(statValue('Schools')).toBe('21 active');
    expect(statValue('Total Students')).toBe('401across all schools');
    expect(statValue('Total Staff')).toBe('29teachers & admins');
    expect(statValue('Avg Students/School')).toBe('201per school');
    expect(screen.getByText('101 students · 9 staff')).toBeInTheDocument();
    expect(screen.getByText('suspended')).toBeInTheDocument();
  });

  it('routes the quick-action cards to users, billing and settings', async () => {
    mocks.fetchOrgSchoolsWithCounts.mockResolvedValue([]);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Manage Users/ }));
    fireEvent.click(screen.getByRole('button', { name: /Billing & Plans/ }));
    fireEvent.click(screen.getByRole('button', { name: /Organization Settings/ }));
    expect(mocks.navigate.mock.calls).toEqual([['/admin/users-roles'], ['/owner/billing'], ['/owner/settings']]);
  });
});
