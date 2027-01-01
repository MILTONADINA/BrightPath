import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), request: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/hooks/useFeatureFlag', () => ({ useFeatureFlag: vi.fn() }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock('@/hooks/useTvet/competencyAttempts', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useTvet/competencyAttempts')>('@/hooks/useTvet/competencyAttempts');
  return { ...actual,
    useCompetencyUnitVersionOptions: () => ({ isPending: false, isError: false,
      data: { data: [{ id: 'version-1', unit_key: 'unit-1', version_no: 1, state: 'published', rule_version_id: 'rule-1' }] } }),
    useCompetencyRuleVersion: () => ({ isPending: false, isError: true, data: undefined }),
    useCompetencyAccommodations: () => ({ isError: true, data: undefined }),
  };
});
vi.mock('@/hooks/useTvet/competencyAwards', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useTvet/competencyAwards')>('@/hooks/useTvet/competencyAwards');
  return { ...actual,
    useCompetencyAwardEligibility: () => ({ data: { result: 'no_rule' }, isSuccess: true, isPending: false, isError: false }),
  };
});

import PerformanceMetricsDashboard from '@/pages/platform/PerformanceMetricsDashboard';
import FeatureFlagsManager from '@/pages/platform/FeatureFlagsManager';
import { CompetencyAssessmentDialog } from '@/pages/tvet/CompetencyAssessmentDialog';
import CompetencyAwardsPage from '@/pages/tvet/competency-awards/CompetencyAwardsPage';

const refusedRead = () => Promise.reject(Object.assign(new Error('Not found'), { response: { status: 404 } }));

const clients: QueryClient[] = [];
function mount(ui: ReactNode, entry = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[entry]}>{ui}</MemoryRouter></QueryClientProvider>);
}

beforeEach(() => vi.resetAllMocks());
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
});

describe('affected screens: real MUI, axe and keyboard', () => {
  it('J056 shows the stored figures and leaves uptime unmeasured; keyboard can leave the screen', async () => {
    const user = userEvent.setup();
    api.get.mockImplementation(async (path: string) =>
      path === '/platform/performance'
        ? { data: { window_hours: 24, request_count: 0, error_count: 0, average_latency_ms: null, hourly: [], endpoints: [], endpoints_truncated: false } }
        : { data: { databaseSize: '12 MB' } });
    const { container } = mount(<><PerformanceMetricsDashboard /><button>Leave metrics</button></>);
    await screen.findByText('12 MB');
    expect(screen.getByText('No requests recorded in the last 24 hours.')).toBeVisible();
    expect(screen.queryByText('0ms')).not.toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Leave metrics' })).toHaveFocus();
    expect(api.get).toHaveBeenCalledWith('/platform/performance');
    expect((await axe(container)).violations).toEqual([]);
  });

  it('J075 refused flags are not an empty inventory and retry is keyboard operable', async () => {
    const user = userEvent.setup();
    const failure = Object.assign(new Error('RELEASE.OPERATION.DISABLED'), { response: { status: 404 } });
    api.get.mockRejectedValue(failure);
    const { container } = mount(<FeatureFlagsManager />);
    await screen.findByText('Feature flags unavailable');
    expect(screen.queryByText('No feature flags configured.')).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    await user.tab();
    const retry = screen.getByRole('button', { name: /retry|try again/i });
    expect(retry).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    expect(api.request).not.toHaveBeenCalled();
  });

  it('J058 unavailable history stays partial and assessment dialog can be closed by keyboard', async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    api.get.mockImplementation(refusedRead);
    mount(<CompetencyAssessmentDialog open onOpenChange={close} />);
    await user.type(screen.getByLabelText('Learner ID'), '11111111-1111-4111-8111-111111111111');
    await user.click(screen.getByRole('combobox', { name: 'Competency unit version' }));
    await user.keyboard('{ArrowDown}{Enter}');
    await screen.findByText(/full attempt history is not available/i);
    expect((await axe(screen.getByRole('dialog'))).violations).toEqual([]);
    screen.getByRole('button', { name: 'Close' }).focus();
    await user.keyboard('{Enter}');
    expect(close).toHaveBeenCalledWith(false);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('J060 unavailable history does not become a successful empty base; learner inputs remain keyboard accessible', async () => {
    const user = userEvent.setup();
    api.get.mockImplementation(refusedRead);
    const { container } = mount(<CompetencyAwardsPage />, '/?studentId=11111111-1111-4111-8111-111111111111&programId=22222222-2222-4222-8222-222222222222');
    await screen.findByText(/full decision history is not available/i);
    expect((await axe(container)).violations).toEqual([]);
    await user.tab();
    expect(screen.getByLabelText('Learner ID')).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Programme ID')).toHaveFocus();
    expect(api.post).not.toHaveBeenCalled();
  });
});
