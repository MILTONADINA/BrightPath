/**
 * FR-001 (BP-BLUEPRINT-0726-001): no alumni metric is collected by default;
 * each activated measure binds every definition element, and the absence of
 * any element denies collection. Portal side: tiles show measure,
 * denominator, nonresponse, window, as-of and completeness; a tile without a
 * definition reads "Not measured" and names the missing elements to
 * administrators; activation sends Idempotency-Key plus body intent_id and
 * renders the server's typed denial by code.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MetricTile } from '@/pages/alumni/outcomes/MetricTile';
import { MetricActivationForm } from '@/pages/alumni/outcomes/MetricActivationForm';
import { authAdmin, envelopeError, metricFixture, ORG, renderWithProviders } from './outcome-test-utils';

const auth = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth.current }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

import { backendApi } from '@/lib/api/backendApi';
const post = backendApi.post as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  auth.current = authAdmin;
  vi.clearAllMocks();
});

describe('FR-001 metric tiles and activation', () => {
  it('a measured tile shows measure, denominator, nonresponse, window, as-of and completeness', () => {
    renderWithProviders(<MetricTile title="Employment rate" metric={metricFixture()} isAdmin />);
    const tile = screen.getByTestId('alumni-metric-tile');
    expect(within(tile).getByText('62 of 200')).toBeInTheDocument();
    expect(within(tile).getByText('Denominator')).toBeInTheDocument();
    expect(within(tile).getByText('138 did not respond')).toBeInTheDocument();
    expect(within(tile).getByText('2025-2026 academic year')).toBeInTheDocument();
    expect(within(tile).getByText('As of')).toBeInTheDocument();
    expect(tile).toHaveAttribute('data-label', 'Complete');
  });

  it('a tile with no approved definition reads Not measured and names every missing element to administrators', () => {
    renderWithProviders(<MetricTile title="Mentors" metric={null} isAdmin />);
    const tile = screen.getByTestId('alumni-metric-tile');
    expect(tile).toHaveAttribute('data-label', 'Not measured');
    expect(within(tile).getByText(/no approved definition exists/)).toBeInTheDocument();
    expect(within(tile).getByText(/denominator rule/)).toBeInTheDocument();
    expect(within(tile).getByText(/nonresponse rule/)).toBeInTheDocument();
    expect(within(tile).queryByText('0')).not.toBeInTheDocument();
  });

  it('non-administrators see Not measured without the element list', () => {
    renderWithProviders(<MetricTile title="Mentors" metric={null} isAdmin={false} />);
    expect(screen.getByText(/no approved definition exists/)).toBeInTheDocument();
    expect(screen.queryByText(/Missing:/)).not.toBeInTheDocument();
  });

  it('a definition with missing elements reads Not measured and lists them', () => {
    const metric = metricFixture({
      completeness: 'NOT_MEASURED', numerator: null, denominator: null, nonresponse_count: null,
      missing_elements: ['event_inventory_ref', 'nonresponse_rule'],
    });
    renderWithProviders(<MetricTile title="Employment rate" metric={metric} isAdmin />);
    expect(screen.getByTestId('alumni-metric-tile')).toHaveAttribute('data-label', 'Not measured');
    expect(screen.getByText(/Missing: approved event and source inventory, nonresponse rule/)).toBeInTheDocument();
  });

  it('activation denied by ALUMNI.METRIC.NOT_MEASURED shows that nothing is collected and what is missing', async () => {
    post.mockRejectedValueOnce(envelopeError('ALUMNI.METRIC.NOT_MEASURED', { missing_elements: ['denominator_rule', 'kill_switch_owner_ref'] }));
    const onActivated = vi.fn();
    renderWithProviders(<MetricActivationForm orgId={ORG} onActivated={onActivated} />);
    fireEvent.change(screen.getByLabelText(/Measure name/), { target: { value: 'Employment rate' } });
    fireEvent.click(screen.getByRole('button', { name: 'Activate metric' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Not activated: nothing will be collected.');
    expect(alert).toHaveTextContent('denominator rule, kill switch owner');
    expect(onActivated).not.toHaveBeenCalled();
  });

  it('activation sends the Idempotency-Key header equal to the body intent_id', async () => {
    post.mockResolvedValueOnce({ data: { id: 'm1', state: 'ACTIVE', version: 1 } });
    const onActivated = vi.fn();
    renderWithProviders(<MetricActivationForm orgId={ORG} onActivated={onActivated} />);
    fireEvent.change(screen.getByLabelText(/Measure name/), { target: { value: 'Employment rate' } });
    fireEvent.change(screen.getByLabelText(/denominator rule/), { target: { value: 'All graduates of the year' } });
    fireEvent.click(screen.getByRole('button', { name: 'Activate metric' }));
    await waitFor(() => expect(onActivated).toHaveBeenCalled());
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/alumni/outcomes/metrics');
    expect(body.organization_id).toBe(ORG);
    expect(body.denominator_rule).toBe('All graduates of the year');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });
});
