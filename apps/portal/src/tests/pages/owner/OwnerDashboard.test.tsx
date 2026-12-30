import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { DashboardMetrics, DashboardSchoolItem, NetworkStats, NetworkSubscription } from '@/lib/api/owner/types-and-context';

type SuspendDialogProps = { open: boolean; onClose: () => void; schoolId: string; schoolName: string; isSuspended: boolean };

const st = vi.hoisted(() => ({
  navigate: vi.fn(),
  searches: [] as string[],
  data: {
    ownerContext: { organization_name: 'Savannah Schools Network' } as { organization_name?: string } | undefined,
    networkStats: undefined as NetworkStats | undefined,
    statsError: null as Error | null,
    retryStats: vi.fn(),
    subscription: undefined as NetworkSubscription | undefined,
    schoolsList: undefined as DashboardSchoolItem[] | undefined,
    schoolsError: null as Error | null,
    retrySchools: vi.fn(),
    networkMetrics: undefined as DashboardMetrics | undefined,
    metricsError: null as Error | null,
    retryMetrics: vi.fn(),
    isLoading: false,
  },
  dialogProps: [] as SuspendDialogProps[],
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => st.navigate };
});
vi.mock('@/hooks/useOwnerDashboardData', () => ({
  useOwnerDashboardData: (search: string) => {
    st.searches.push(search);
    return st.data;
  },
}));
vi.mock('@/components/owner/SuspendSchoolDialog', () => ({
  SuspendSchoolDialog: (props: SuspendDialogProps) => {
    st.dialogProps.push(props);
    return props.open ? <div role="dialog" aria-label={`Change status of ${props.schoolName}`} /> : null;
  },
}));

import OwnerDashboard from '@/pages/owner/OwnerDashboard';

const active: DashboardSchoolItem = { id: 'sch-1', name: 'Kibera Primary', principal_name: 'Grace Wanjiru', student_count: 640, staff_count: 31, status: 'active' };
const suspended: DashboardSchoolItem = { id: 'sch-2', name: 'Lake View Academy', principal_name: null, student_count: 210, staff_count: 12, status: 'suspended' };

const renderPage = () => render(<MemoryRouter><OwnerDashboard /></MemoryRouter>);

beforeEach(() => {
  st.navigate.mockReset();
  st.searches = [];
  st.dialogProps = [];
  st.data.ownerContext = { organization_name: 'Savannah Schools Network' };
  st.data.networkStats = { totalSchools: 2, totalStudents: 850, totalStaff: 43 };
  st.data.statsError = null;
  st.data.retryStats.mockReset();
  st.data.subscription = { plan_catalog: { display_name: 'Network Pro' }, current_period_end: undefined };
  st.data.schoolsList = [active, suspended];
  st.data.schoolsError = null;
  st.data.retrySchools.mockReset();
  st.data.networkMetrics = { recentEnrollments: 37, collectionRates: [{ schoolId: 'sch-1', schoolName: 'Kibera Primary', rate: 82 }] };
  st.data.metricsError = null;
  st.data.retryMetrics.mockReset();
  st.data.isLoading = false;
});

describe('OwnerDashboard', () => {
  it('shows only a loading status while the dashboard reads are pending', () => {
    st.data.isLoading = true;
    renderPage();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Network Dashboard' })).toBeNull();
  });

  it('shows network totals, subscription, metrics and the school rows from the data', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Network Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Managing 2 schools across your network')).toBeInTheDocument();
    expect(screen.getByText('Savannah Schools Network')).toBeInTheDocument();
    expect(screen.getByText('850')).toBeInTheDocument();
    expect(screen.getByText('Network Pro')).toBeInTheDocument();
    expect(screen.getByText('37')).toBeInTheDocument();
    expect(screen.getByText('82%')).toBeInTheDocument();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Kibera Primary')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Grace Wanjiru')).toBeInTheDocument();
    expect(within(rows[0]).getByText('640')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Active')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Suspended')).toBeInTheDocument();
    expect(st.searches[0]).toBe('');
  });

  it('a failed stats read is shown as a retryable failure, never as a network of zero schools', () => {
    st.data.statsError = new Error('503');
    st.data.networkStats = undefined;
    renderPage();
    expect(screen.getByText('Network size unavailable')).toBeInTheDocument();
    expect(screen.getByText(/This is NOT a network of zero schools/)).toBeInTheDocument();
    expect(screen.queryByText('Total Schools')).toBeNull();
    const alert = screen.getByText(/Network totals could not be loaded/).closest('[role="alert"]');
    if (!(alert instanceof HTMLElement)) throw new Error('stats alert missing');
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(st.data.retryStats).toHaveBeenCalledTimes(1);
  });

  it('a failed schools read is a retryable failure, not the empty-network state', () => {
    st.data.schoolsError = new Error('403');
    renderPage();
    expect(screen.getByText(/This is NOT an empty network/)).toBeInTheDocument();
    expect(screen.queryByText('No schools in your network yet')).toBeNull();
    const alert = screen.getByText(/schools list could not be loaded/).closest('[role="alert"]');
    if (!(alert instanceof HTMLElement)) throw new Error('schools alert missing');
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(st.data.retrySchools).toHaveBeenCalledTimes(1);
  });

  it('a failed metrics read shows the metrics failure and no metric figures', () => {
    st.data.metricsError = new Error('500');
    renderPage();
    expect(screen.getByText(/Network metrics could not be loaded/)).toBeInTheDocument();
    expect(screen.queryByText('Network-Wide Metrics')).toBeNull();
    const alert = screen.getByText(/Network metrics could not be loaded/).closest('[role="alert"]');
    if (!(alert instanceof HTMLElement)) throw new Error('metrics alert missing');
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(st.data.retryMetrics).toHaveBeenCalledTimes(1);
  });

  it('shows the empty-network state with an add-school action when there are no schools', () => {
    st.data.schoolsList = [];
    renderPage();
    expect(screen.getByText('No schools in your network yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Your First School' }));
    expect(st.navigate).toHaveBeenCalledWith('/owner/schools?action=add');
  });

  it('passes the typed search text to the dashboard data hook', () => {
    renderPage();
    fireEvent.change(screen.getByPlaceholderText('Search schools...'), { target: { value: 'Kibera' } });
    expect(st.searches[st.searches.length - 1]).toBe('Kibera');
  });

  it('row actions navigate to the exact school and to principal assignment for a school without one', () => {
    renderPage();
    const rows = screen.getAllByRole('row').slice(1);
    fireEvent.click(within(rows[0]).getByRole('button', { name: 'View Details' }));
    expect(st.navigate).toHaveBeenLastCalledWith('/owner/schools/sch-1');
    fireEvent.click(within(rows[1]).getByRole('button', { name: 'Assign Principal' }));
    expect(st.navigate).toHaveBeenLastCalledWith('/owner/assign-principals?school=sch-2');
  });

  it('Suspend opens the status dialog for that active school; Reactivate opens it marked suspended', () => {
    renderPage();
    expect(screen.queryByRole('dialog')).toBeNull();
    const rows = screen.getAllByRole('row').slice(1);
    fireEvent.click(within(rows[0]).getByRole('button', { name: 'Suspend' }));
    expect(screen.getByRole('dialog', { name: 'Change status of Kibera Primary' })).toBeInTheDocument();
    expect(st.dialogProps[st.dialogProps.length - 1]).toMatchObject({ open: true, schoolId: 'sch-1', schoolName: 'Kibera Primary', isSuspended: false });
    act(() => st.dialogProps[st.dialogProps.length - 1].onClose());
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(within(rows[1]).getByRole('button', { name: 'Reactivate' }));
    expect(st.dialogProps[st.dialogProps.length - 1]).toMatchObject({ open: true, schoolId: 'sch-2', isSuspended: true });
  });

  it('quick actions navigate to their exact destinations', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Invite Principal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Network Analytics' }));
    fireEvent.click(screen.getByRole('button', { name: 'Manage Billing' }));
    fireEvent.click(screen.getByRole('button', { name: 'View Network Analytics' }));
    expect(st.navigate.mock.calls.map((c) => c[0])).toEqual([
      '/owner/assign-principals',
      '/owner/analytics',
      '/owner/billing',
      '/owner/analytics',
    ]);
  });
});
