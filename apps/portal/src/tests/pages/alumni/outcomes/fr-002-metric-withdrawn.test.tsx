/**
 * FR-002 (BP-BLUEPRINT-0726-001): a metric is never labelled complete without
 * source and nonresponse evidence; a correction withdraws the claim
 * (revocation, not edit); zero placeholders such as `mentors: 0` and
 * `publicProfiles: 0` are never presented as measurements.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { MetricTile } from '@/pages/alumni/outcomes/MetricTile';
import { tileLabel } from '@/pages/alumni/outcomes/MetricTile.helpers';
import { MetricAdminActions } from '@/pages/alumni/outcomes/MetricAdminActions';
import { AlumniOutcomeTilesSection } from '@/pages/alumni/outcomes/AlumniOutcomeTilesSection';
import { authAdmin, envelopeError, metricFixture, METRIC, ORG, renderWithProviders } from './outcome-test-utils';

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

describe('FR-002 completeness, withdrawal and zero placeholders', () => {
  it('never labels Complete without both a denominator and a nonresponse count', () => {
    expect(tileLabel(metricFixture({ nonresponse_count: null }))).toBe('Incomplete');
    expect(tileLabel(metricFixture({ denominator: null }))).toBe('Not measured');
    expect(tileLabel(metricFixture({ completeness: 'INCOMPLETE' }))).toBe('Incomplete');
    expect(tileLabel(metricFixture())).toBe('Complete');
    expect(tileLabel(null)).toBe('Not measured');
  });

  it('a suppressed metric is Hidden and shows no number', () => {
    const metric = metricFixture({ suppressed: true, completeness: 'NOT_MEASURED', numerator: null, denominator: null });
    renderWithProviders(<MetricTile title="Employment rate" metric={metric} isAdmin />);
    expect(screen.getByText('Hidden: fewer than 10 people.')).toBeInTheDocument();
    expect(screen.queryByText(/of 200/)).not.toBeInTheDocument();
  });

  it('a withdrawn claim reads Withdrawn and carries no figure', () => {
    renderWithProviders(<MetricTile title="Employment rate" metric={metricFixture()} withdrawn isAdmin />);
    const tile = screen.getByTestId('alumni-metric-tile');
    expect(tile).toHaveAttribute('data-label', 'Withdrawn');
    expect(screen.getByText(/revoked after a correction/)).toBeInTheDocument();
    expect(screen.queryByText('62 of 200')).not.toBeInTheDocument();
  });

  it('a server-reported WITHDRAWN state is rendered as withdrawn', () => {
    renderWithProviders(<MetricTile title="Employment rate" metric={metricFixture({ state: 'WITHDRAWN' })} isAdmin />);
    expect(screen.getByTestId('alumni-metric-tile')).toHaveAttribute('data-label', 'Withdrawn');
  });

  it('withdraw posts a revocation with an Idempotency-Key and the same intent_id', async () => {
    post.mockResolvedValueOnce({ data: { id: METRIC, state: 'WITHDRAWN', version: 2 } });
    const onWithdrawn = vi.fn();
    renderWithProviders(
      <MetricAdminActions orgId={ORG} metricId={METRIC} version={1} withdrawn={false} onWithdrawn={onWithdrawn} onKillSwitch={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText(/Correction record reference/), { target: { value: 'CR-2026-07' } });
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw claim' }));
    await waitFor(() => expect(onWithdrawn).toHaveBeenCalledWith(2));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/alumni/outcomes/metrics/${METRIC}/withdraw`);
    expect(body).toEqual({
      organization_id: ORG,
      intent_id: config.headers['Idempotency-Key'],
      expected_version: 1,
      reason_code: 'CORRECTION_ISSUED',
      correction_ref: 'CR-2026-07',
    });
    expect(typeof config.headers['Idempotency-Key']).toBe('string');
  });

  it('a version conflict is reported by its code, not by status', async () => {
    post.mockRejectedValueOnce(envelopeError('ALUMNI.OUTCOMES.VERSION_CONFLICT', undefined, 500));
    renderWithProviders(
      <MetricAdminActions orgId={ORG} metricId={METRIC} version={1} withdrawn={false} onWithdrawn={vi.fn()} onKillSwitch={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText(/Correction record reference/), { target: { value: 'CR-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw claim' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The metric changed since it was loaded');
  });

  it('without a known version the withdraw and kill switch stay disabled', () => {
    renderWithProviders(
      <MetricAdminActions orgId={ORG} metricId={METRIC} version={null} withdrawn={false} onWithdrawn={vi.fn()} onKillSwitch={vi.fn()} />,
    );
    expect(screen.queryByRole('button', { name: 'Withdraw claim' })).not.toBeInTheDocument();
    expect(screen.getByText(/need the metric version/)).toBeInTheDocument();
  });

  it('the dashboard section shows mentors and public profiles as Not measured, never as zero', () => {
    renderWithProviders(<AlumniOutcomeTilesSection />);
    const tiles = screen.getAllByTestId('alumni-metric-tile');
    expect(tiles.map((t) => t.getAttribute('aria-label'))).toEqual(
      expect.arrayContaining(['Mentors: Not measured', 'Public profiles: Not measured']),
    );
    tiles.forEach((t) => expect(t.textContent).not.toMatch(/(^|\s)0(\s|$)/));
    expect(screen.queryByText('Complete')).not.toBeInTheDocument();
  });
});
