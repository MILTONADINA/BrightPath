/** Screen states that had no test: flag loading, empty, populated, 401 and 403; competency unknown states. */
import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), request: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => '70000000-0000-4000-8000-000000000001' }),
}));
vi.mock('@/hooks/useFeatureFlag', () => ({ useFeatureFlag: vi.fn() }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/hooks/useTvet/competencyAwards', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useTvet/competencyAwards')>(
    '@/hooks/useTvet/competencyAwards'
  );
  return {
    ...actual,
    useCompetencyAwardEligibility: () => ({
      data: {
        result: 'eligible',
        ruleVersionId: 'rule-1',
        requiredUnitKeys: ['WELD-01'],
        unmetUnitKeys: [],
        evidenceOutcomeIds: ['outcome-1'],
      },
      error: null,
      isSuccess: true,
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    }),
  };
});

import FeatureFlagsManager from '@/pages/platform/FeatureFlagsManager';
import { CompetencyAssessmentDialog } from '@/pages/tvet/CompetencyAssessmentDialog';
import CompetencyAwardsPage from '@/pages/tvet/competency-awards/CompetencyAwardsPage';
import { UNIT_VERSION } from '@/pages/tvet/competency-attempts/competency-test-fixtures';

const clients: QueryClient[] = [];
function mount(ui: ReactNode, entry = '/') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => vi.resetAllMocks());
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
});

describe('PB-10 release control flag screen states', () => {
  it('PB-10 shows loading, not an inventory, while the read is pending', () => {
    api.request.mockReturnValue(new Promise(() => {}));
    mount(<FeatureFlagsManager />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('No feature flags configured.')).not.toBeInTheDocument();
    expect(screen.queryByText('All Feature Flags')).not.toBeInTheDocument();
  });

  it('PB-10 says empty only when the server answered with no flags', async () => {
    api.request.mockResolvedValue({ data: [] });
    mount(<FeatureFlagsManager />);
    expect(await screen.findByText('No feature flags configured.')).toBeInTheDocument();
    expect(screen.queryByText('Feature flags unavailable')).not.toBeInTheDocument();
  });

  it('PB-10 lists the served flag', async () => {
    api.request.mockResolvedValue({
      data: [{ key: 'offline_packs', enabled: false, description: null }],
    });
    mount(<FeatureFlagsManager />);
    expect(await screen.findByText('offline_packs')).toBeInTheDocument();
  });

  it.each([401, 403])(
    'PB-10 a %i refusal is unavailable, never an empty inventory',
    async (status) => {
      api.request.mockRejectedValue(Object.assign(new Error('refused'), { response: { status } }));
      mount(<FeatureFlagsManager />);
      expect(await screen.findByText('Feature flags unavailable')).toBeInTheDocument();
      expect(screen.queryByText('No feature flags configured.')).not.toBeInTheDocument();
      expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    }
  );
});

describe('competency screens keep an unread record unknown', () => {
  it('PB-02 the assessment dialog says the rule is not available and reads no rule', async () => {
    const user = userEvent.setup();
    api.get.mockImplementation((url: string) =>
      Promise.resolve(
        url === '/students'
          ? { data: [{ id: '11111111-1111-4111-8111-111111111111', organization_id: '70000000-0000-4000-8000-000000000001', first_name: 'Test', last_name: 'Learner', admission_number: 'ADM-1' }] }
          : { data: { data: [UNIT_VERSION] } }
      )
    );
    mount(<CompetencyAssessmentDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole('combobox', { name: 'Learner' }));
    await user.click(await screen.findByRole('option', { name: /Test Learner/ }));
    await user.click(await screen.findByRole('combobox', { name: /Competency unit version/ }));
    await user.keyboard('{ArrowDown}{Enter}');
    expect(
      await screen.findByText(/rule details for this unit are not available/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record component outcome' })).toBeDisabled();
    // FR-022: accommodations are read; the unpublished rule still is not.
    expect(new Set(api.get.mock.calls.map(([url]) => String(url).split('?')[0]))).toEqual(
      new Set(['/students', '/tvet/competency-unit-versions', '/tvet/accommodations'])
    );
  });

  it('PB-03 recording a decision with unread history shows the base as unknown, not as the first decision', async () => {
    const user = userEvent.setup();
    mount(
      <CompetencyAwardsPage />,
      '/?studentId=11111111-1111-4111-8111-111111111111&programId=22222222-2222-4222-8222-222222222222'
    );
    await screen.findByText(/full decision history is not available/i);
    await user.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(await screen.findByText('Base decision: unknown')).toBeInTheDocument();
    expect(screen.queryByText(/first decision/i)).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });
});
