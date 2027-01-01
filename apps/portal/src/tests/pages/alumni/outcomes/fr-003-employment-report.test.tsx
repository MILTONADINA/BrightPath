/**
 * FR-003 (BP-BLUEPRINT-0727-001): an employment report binds the exact
 * cohort, period, provenance and nonresponse or selection-bias limits;
 * nonrespondents stay in the approved denominator and are reported
 * distinctly; no denominator is fabricated.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import EmploymentOutcomesReport from '@/pages/alumni/outcomes/EmploymentOutcomesReport';
import { authAdmin, COHORT, employmentFixture, envelopeError, networkError, ORG, renderWithProviders } from './outcome-test-utils';

const auth = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth.current }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

// The cohort picker has its own test; here only the report reads are served.
vi.mock('@/pages/alumni/outcomes/CohortWorkspace', () => ({ CohortWorkspace: () => null }));

import { backendApi } from '@/lib/api/backendApi';
const get = backendApi.get as unknown as ReturnType<typeof vi.fn>;
const PATH = `/alumni/outcomes/employment?cohort=${COHORT}`;

beforeEach(() => {
  auth.current = authAdmin;
  online.value = true;
  vi.clearAllMocks();
});

describe('FR-003 employment outcomes report', () => {
  it('binds cohort, period, provenance and the selection-bias note', async () => {
    get.mockResolvedValueOnce({ data: employmentFixture() });
    renderWithProviders(<EmploymentOutcomesReport />, PATH);
    expect(await screen.findByText(/Graduate tracer survey 2025 v2/)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`Research cohort ${COHORT}`))).toBeInTheDocument();
    expect(screen.getByText('Period')).toBeInTheDocument();
    expect(screen.getByText(/Respondents skew toward alumni living in Nairobi/)).toBeInTheDocument();
    expect(screen.getByText('200 people in the approved cohort')).toBeInTheDocument();
  });

  it('shows nonresponse as its own category with a labelled bar and keeps it in the denominator', async () => {
    get.mockResolvedValueOnce({ data: employmentFixture() });
    renderWithProviders(<EmploymentOutcomesReport />, PATH);
    expect(await screen.findByText(/138 of 200 did not respond \(69%\)\. They stay in the denominator/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: /Nonresponse 69%/ })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Did not respond' })).toBeInTheDocument();
    expect(screen.getByText('Nonresponse is never counted as unemployment.')).toBeInTheDocument();
    expect(screen.queryByText(/unemployed/i)).not.toBeInTheDocument();
  });

  it('suppressed cells read Hidden (fewer than N people) and show no number', async () => {
    get.mockResolvedValueOnce({ data: employmentFixture() });
    renderWithProviders(<EmploymentOutcomesReport />, PATH);
    expect((await screen.findAllByText('Hidden (fewer than 10 people)')).length).toBeGreaterThanOrEqual(2);
  });

  it('never makes a complete-population claim and never asks for one', async () => {
    get.mockResolvedValueOnce({ data: employmentFixture({ coverage: 'COMPLETE_POPULATION' }) });
    renderWithProviders(<EmploymentOutcomesReport />, PATH);
    await screen.findByText(/Graduate tracer survey/);
    expect(screen.queryByText(/complete population/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^complete$/i)).not.toBeInTheDocument();
    const [url, config] = get.mock.calls[0];
    expect(url).toBe('/alumni/outcomes/employment');
    expect(config.params).toEqual({ organization_id: ORG, cohort_id: COHORT });
  });

  it('a rejected denominator is explained by its code and publishes no figure', async () => {
    get.mockRejectedValueOnce(envelopeError('ALUMNI.OUTCOME.DENOMINATOR_REJECTED'));
    renderWithProviders(<EmploymentOutcomesReport />, PATH);
    expect(await screen.findByRole('alert')).toHaveTextContent('do not fit the approved denominator');
  });

  it('without a cohort the report shows the empty state and makes no request', () => {
    renderWithProviders(<EmploymentOutcomesReport />, '/alumni/outcomes/employment');
    expect(screen.getByText('Nothing to show yet')).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('loading, offline, denied, disabled and error states are distinct', async () => {
    get.mockReturnValueOnce(new Promise(() => {}));
    const loading = renderWithProviders(<EmploymentOutcomesReport />, PATH);
    expect(screen.getByText(/Loading the employment report/)).toBeInTheDocument();
    loading.unmount();

    online.value = false;
    const off = renderWithProviders(<EmploymentOutcomesReport />, PATH);
    expect(screen.getByText(/Nothing is saved locally/)).toBeInTheDocument();
    off.unmount();
    online.value = true;

    get.mockRejectedValueOnce(envelopeError('OPERATION.NOT_PERMITTED'));
    const denied = renderWithProviders(<EmploymentOutcomesReport />, PATH);
    expect(await screen.findByText('You do not have access')).toBeInTheDocument();
    denied.unmount();

    get.mockRejectedValueOnce(envelopeError('RELEASE.OPERATION.DISABLED'));
    const disabled = renderWithProviders(<EmploymentOutcomesReport />, PATH);
    expect(await screen.findByText('Not available in this release')).toBeInTheDocument();
    disabled.unmount();

    get.mockRejectedValueOnce(envelopeError('INTERNAL_SERVER_ERROR'));
    const failed = renderWithProviders(<EmploymentOutcomesReport />, PATH);
    expect(await screen.findByText('This view could not be loaded')).toBeInTheDocument();
    failed.unmount();

    get.mockRejectedValueOnce(networkError());
    renderWithProviders(<EmploymentOutcomesReport />, PATH);
    expect(await screen.findByText('You are offline')).toBeInTheDocument();
  });
});
