/**
 * Applications queue (feature 04 Screen Requirements): loading, empty, error
 * with retry, denied, state filter, freshness and the "evidence changed since
 * review" banner; keyset pages with limit <= 100 from GET /admissions/applications.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import ApplicationsQueue from '@/pages/admissions/ApplicationsQueue';
import { APP_ID, ORG, apiError, renderAt } from './admissions-test-utils';

const mockGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    getCurrentOrganizationId: () => '11111111-1111-4111-8111-111111111111',
    user: { id: '66666666-6666-4666-8666-666666666666' },
  }),
}));

const row = (overrides: Record<string, unknown> = {}) => ({
  id: APP_ID,
  organization_id: ORG,
  state: 'UNDER_REVIEW',
  version: 4,
  display_state: 'PENDING_NOT_ADMITTED',
  evidence_changed_since_review: true,
  created_at: '2026-11-01T08:00:00.000Z',
  updated_at: '2026-11-05T09:30:00.000Z',
  ...overrides,
});

const page = (data: unknown[], meta = { limit: 25, hasMore: false, nextCursor: null as string | null }) => ({
  data: { data, meta },
});

const show = () => renderAt('/admissions/applications', '/admissions/applications', <ApplicationsQueue />);

describe('ApplicationsQueue', () => {
  beforeEach(() => mockGet.mockReset());

  it('shows a loading state, then the rows with state, freshness and the evidence-changed banner', async () => {
    mockGet.mockResolvedValueOnce(page([row()]));
    show();
    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
    const table = await screen.findByRole('table', { name: 'Applications' });
    expect(within(table).getByText('UNDER_REVIEW')).toBeInTheDocument();
    expect(within(table).getByText('Pending, not admitted')).toBeInTheDocument();
    expect(within(table).getByText('Evidence changed since review')).toBeInTheDocument();
    expect(table.querySelector('time')?.getAttribute('dateTime')).toBe('2026-11-05T09:30:00.000Z');
    expect(screen.getByText(/evidence changed after the last review/i)).toBeInTheDocument();
    expect(screen.getByText(/nothing on this page is saved on this device/i)).toBeInTheDocument();
  });

  it('scopes the read to the caller school and bounds the page size', async () => {
    mockGet.mockResolvedValueOnce(page([]));
    show();
    await screen.findByText('No applications');
    const [path, config] = mockGet.mock.calls[0] as [string, { params: Record<string, unknown> }];
    expect(path).toBe('/admissions/applications');
    expect(config.params.organization_id).toBe(ORG);
    expect(Number(config.params.limit)).toBeLessThanOrEqual(100);
    expect(config.params).not.toHaveProperty('cursor');
  });

  it('shows the empty state', async () => {
    mockGet.mockResolvedValueOnce(page([]));
    show();
    expect(await screen.findByText('No applications')).toBeInTheDocument();
  });

  it('shows an error with a working retry', async () => {
    mockGet.mockRejectedValueOnce(apiError(500, 'INTERNAL_ERROR')).mockResolvedValueOnce(page([row()]));
    show();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/couldn't load/i);
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('table', { name: 'Applications' })).toBeInTheDocument();
  });

  it('renders the denied state for RELEASE.OPERATION.DISABLED', async () => {
    mockGet.mockRejectedValueOnce(apiError(404, 'RELEASE.OPERATION.DISABLED'));
    show();
    expect(await screen.findByTestId('admissions-denied')).toBeInTheDocument();
  });

  it('renders the denied state for a capability refusal', async () => {
    mockGet.mockRejectedValueOnce(apiError(403, 'FORBIDDEN'));
    show();
    expect(await screen.findByTestId('admissions-denied')).toBeInTheDocument();
  });

  it('sends the state filter and restarts paging', async () => {
    mockGet.mockResolvedValue(page([row()]));
    show();
    await screen.findByRole('table', { name: 'Applications' });
    fireEvent.mouseDown(screen.getByLabelText('State'));
    fireEvent.click(await screen.findByRole('option', { name: 'withdrawn' }));
    await waitFor(() => {
      const last = mockGet.mock.calls.slice(-1)[0] as [string, { params: Record<string, unknown> }];
      expect(last[1].params.state).toBe('WITHDRAWN');
    });
  });

  it('follows the keyset cursor to the next page', async () => {
    mockGet
      .mockResolvedValueOnce(page([row()], { limit: 25, hasMore: true, nextCursor: APP_ID }))
      .mockResolvedValueOnce(page([row({ id: '77777777-7777-4777-8777-777777777777' })]));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Next page' }));
    await waitFor(() => {
      const last = mockGet.mock.calls.slice(-1)[0] as [string, { params: Record<string, unknown> }];
      expect(last[1].params.cursor).toBe(APP_ID);
    });
  });

  it('never conveys "evidence unchanged" or "not reviewed" by colour alone', async () => {
    mockGet.mockResolvedValueOnce(page([
      row({ evidence_changed_since_review: false }),
      row({ id: '88888888-8888-4888-8888-888888888888', evidence_changed_since_review: null }),
    ]));
    show();
    expect(await screen.findByText('Unchanged since review')).toBeInTheDocument();
    expect(screen.getByText('Not reviewed yet')).toBeInTheDocument();
  });
});
