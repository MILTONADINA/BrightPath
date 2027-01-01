/**
 * US-49.1 (BP-BLUEPRINT-0726-AC-001) portal journey: an alumni dashboard with
 * no approved definition shows "Not measured"; activating a measure with a
 * missing element is denied and nothing is collected; a measure without
 * nonresponse evidence is never labelled complete; a correction withdraws
 * the unsupported claim.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { AlumniOutcomeTilesSection } from '@/pages/alumni/outcomes/AlumniOutcomeTilesSection';
import { authAdmin, envelopeError, metricFixture, METRIC, renderWithProviders } from './outcome-test-utils';

const auth = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth.current }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

import { backendApi } from '@/lib/api/backendApi';
const get = backendApi.get as unknown as ReturnType<typeof vi.fn>;
const post = backendApi.post as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  auth.current = authAdmin;
  vi.clearAllMocks();
});

describe('US-49.1 no metric is collected or called complete without its basis', () => {
  it('denies a partial definition, never labels an unevidenced value complete, and withdraws on correction', async () => {
    // The school's paged list holds a measure only once it is activated.
    const listed: object[] = [];
    let detail: object = {};
    get.mockImplementation(async (url: string) =>
      url === '/alumni/outcomes/metrics'
        ? { data: { data: [...listed], next_cursor: null } }
        : { data: detail },
    );
    renderWithProviders(<AlumniOutcomeTilesSection />);

    // Given a dashboard with no approved definition: Not measured, no zero.
    const initial = screen.getAllByTestId('alumni-metric-tile');
    initial.forEach((t) => expect(t).toHaveAttribute('data-label', 'Not measured'));
    expect(screen.queryByText('Complete')).not.toBeInTheDocument();

    // When I activate a measure missing its nonresponse rule: denied, nothing collected.
    fireEvent.click(screen.getByRole('button', { name: 'Activate a metric definition' }));
    post.mockRejectedValueOnce(envelopeError('ALUMNI.METRIC.NOT_MEASURED', { missing_elements: ['nonresponse_rule'] }));
    fireEvent.change(screen.getByLabelText(/Measure name/), { target: { value: 'Further study rate' } });
    fireEvent.click(screen.getByRole('button', { name: 'Activate metric' }));
    expect(await screen.findByText(/Not activated: nothing will be collected\. Missing: nonresponse rule\./)).toBeInTheDocument();
    expect(screen.getAllByTestId('alumni-metric-tile')).toHaveLength(initial.length);

    // And a completed definition whose value lacks nonresponse evidence is Incomplete, not Complete.
    post.mockImplementationOnce(async () => {
      listed.push({ id: METRIC, name: 'Further study rate', state: 'ACTIVE', version: 1, kill_switch_engaged: false });
      return { data: { id: METRIC, state: 'ACTIVE', version: 1 } };
    });
    detail = metricFixture({ name: 'Further study rate', completeness: 'INCOMPLETE', nonresponse_count: null, version: 1 });
    fireEvent.change(screen.getByLabelText(/nonresponse rule/), { target: { value: 'Nonrespondents stay in the denominator' } });
    fireEvent.click(screen.getByRole('button', { name: 'Activate metric' }));
    expect(await screen.findByLabelText('Further study rate: Incomplete')).toBeInTheDocument();
    expect(screen.queryByText('Complete')).not.toBeInTheDocument();

    // And the correction withdraws the unsupported claim (revocation, not edit).
    post.mockResolvedValueOnce({ data: { id: METRIC, state: 'WITHDRAWN', version: 2 } });
    detail = metricFixture({ completeness: 'NOT_MEASURED', numerator: null, denominator: null, nonresponse_count: null, state: 'WITHDRAWN', version: 2 });
    fireEvent.change(screen.getByLabelText(/Correction record reference/), { target: { value: 'CR-9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw claim' }));
    await waitFor(() => expect(screen.getByLabelText('Further study rate: Withdrawn')).toBeInTheDocument());
    const withdrawCall = post.mock.calls.find(([url]) => String(url).endsWith('/withdraw'));
    expect(withdrawCall?.[1]).toMatchObject({ expected_version: 1, correction_ref: 'CR-9' });
  });
});
