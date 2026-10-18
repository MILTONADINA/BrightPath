import { describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { tenantTodayMock } = vi.hoisted(() => ({
  tenantTodayMock: vi.fn(() => '2026-08-21'),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('@/lib/date/tenant-day', () => ({ tenantToday: tenantTodayMock }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

const createActivityAssessmentMock = vi.fn().mockResolvedValue({ id: 'a1' });
const fetchActivityAssessmentsMock = vi.fn().mockResolvedValue([]);
const getActivityAssessmentStatsMock = vi.fn().mockResolvedValue({
  totalAssessments: 12,
  recentActivity: 9,
  todayActivities: 3,
  highEngagement: 7,
});

vi.mock('@/lib/api/institution', () => ({
  fetchActivityAssessments: (...args: any[]) => fetchActivityAssessmentsMock(...args),
  createActivityAssessment: (...args: any[]) => createActivityAssessmentMock(...args),
  getActivityAssessmentStats: (...args: any[]) => getActivityAssessmentStatsMock(...args),
  fetchActiveStudents: vi.fn().mockResolvedValue([])
}));

// Capture props so the test can drive setNewAssessment + onSave directly.
let dialogProps: any = null;
vi.mock('@/pages/preprimary/RecordActivityDialog', () => ({
  RecordActivityDialog: (props: any) => {
    dialogProps = props;
    return <div data-testid="RecordActivityDialog">{props.children || 'RecordActivityDialog'}</div>;
  }
}));

vi.mock('@/pages/preprimary/ActivityCards', () => ({
  ActivityCards: (props: any) => <div data-testid="ActivityCards">{props.children || 'ActivityCards'}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

import ActivityAssessment from '@/pages/preprimary/ActivityAssessment';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ActivityAssessment', () => {
  it('INV-TRUTH-001: distinguishes an assessments outage from zero observations', async () => {
    fetchActivityAssessmentsMock.mockRejectedValueOnce(new Error('offline'));
    const localQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByTestId, queryByText } = render(<QueryClientProvider client={localQc}><MemoryRouter><ActivityAssessment /></MemoryRouter></QueryClientProvider>);
    expect(await findByTestId('read-error')).toBeTruthy();
    expect(queryByText('Total Observations')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<ActivityAssessment />);
    expect(container).toBeTruthy();
  });

  it('renders the authoritative today and high-engagement counts without passing a fake student filter', async () => {
    getActivityAssessmentStatsMock.mockClear();
    const { findByText } = wrap(<ActivityAssessment />);

    const todayTitle = await findByText("Today's Activities");
    const highTitle = await findByText('High Engagement');
    expect(todayTitle.closest('[data-testid="card"]')).toHaveTextContent('3');
    expect(highTitle.closest('[data-testid="card"]')).toHaveTextContent('7');
    expect(getActivityAssessmentStatsMock).toHaveBeenCalledWith();
  });

  it('fetches assessments with a single child-id arg (never tenantId, never an object)', async () => {
    fetchActivityAssessmentsMock.mockClear();
    wrap(<ActivityAssessment />);
    // Default child filter is "all" → first arg must be undefined (not the tenantId),
    // and there must be no stray second/object argument dropped into the date slot.
    await waitFor(() => expect(fetchActivityAssessmentsMock).toHaveBeenCalled());
    const call = fetchActivityAssessmentsMock.mock.calls[0];
    expect(call[0]).toBeUndefined();
    expect(call.length).toBeLessThanOrEqual(1);
  });

  it('omits engagement_level from the create payload when it is left unselected', async () => {
    createActivityAssessmentMock.mockClear();
    dialogProps = null;
    const { act } = await import('@testing-library/react');
    wrap(<ActivityAssessment />);
    await waitFor(() => expect(dialogProps).toBeTruthy());

    // Fill the required fields but leave engagement_level as the initial ''.
    act(() => {
      dialogProps.setNewAssessment({
        student_id: 's1',
        activity_type: 'play',
        activity_name: 'Block Tower',
        engagement_level: '',
        skill_demonstrated: 'sharing',
        observations: 'happy'
      });
    });
    act(() => {
      dialogProps.onSave();
    });

    await waitFor(() => expect(createActivityAssessmentMock).toHaveBeenCalledTimes(1));
    const payload = createActivityAssessmentMock.mock.calls[0][0];
    expect('engagement_level' in payload).toBe(false);
    expect(payload.student_id).toBe('s1');
    expect(payload.assessment_date).toBe('2026-08-21');
    expect(tenantTodayMock).toHaveBeenCalledWith('Pacific/Kiritimati');
  });

  it('includes engagement_level when a level is selected', async () => {
    createActivityAssessmentMock.mockClear();
    dialogProps = null;
    const { act } = await import('@testing-library/react');
    wrap(<ActivityAssessment />);
    await waitFor(() => expect(dialogProps).toBeTruthy());

    act(() => {
      dialogProps.setNewAssessment({
        student_id: 's2',
        activity_type: 'art',
        activity_name: 'Painting',
        engagement_level: 'high',
        skill_demonstrated: '',
        observations: ''
      });
    });
    act(() => {
      dialogProps.onSave();
    });

    await waitFor(() => expect(createActivityAssessmentMock).toHaveBeenCalledTimes(1));
    const payload = createActivityAssessmentMock.mock.calls[0][0];
    expect(payload.engagement_level).toBe('high');
  });
});
