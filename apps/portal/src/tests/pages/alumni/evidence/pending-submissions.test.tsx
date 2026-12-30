/** J177-a, J178-a, J179-a: publish a waiting submission with no typed id. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import EvidencePanel from '@/pages/alumni/evidence/EvidencePanel';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));

const waiting = (over: object) => ({
  submission_id: 's1',
  subject_key: 'metric-1',
  reason: 'annual return',
  policy_version_ref: 'policy-1',
  snapshot_at: '2026-01-01T00:00:00Z',
  expires_at: '2099-01-01T00:00:00Z',
  submitted_by_me: false,
  ...over,
});

const answer = (pending: () => Promise<unknown>) =>
  get.mockImplementation((url: string) =>
    url.endsWith('/pending/submissions')
      ? pending()
      : Promise.resolve({ data: { data: [], next_cursor: null } }));

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EvidencePanel />
    </QueryClientProvider>,
  );

beforeEach(() => {
  get.mockReset();
  post.mockReset().mockResolvedValue({ data: {} });
});

describe('waiting evidence submissions', () => {
  it('publishes the listed submission', async () => {
    answer(() => Promise.resolve({ data: { data: [waiting({})], next_cursor: null } }));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Publish metric-1' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        '/alumni/outcomes/evidence/metric-values/s1/publish',
        { organization_id: 'school-1' },
      ));
  });

  it('offers no publish control on my own submission', async () => {
    answer(() => Promise.resolve({ data: { data: [waiting({ submitted_by_me: true })], next_cursor: null } }));
    show();
    expect(await screen.findByText(/another named approver publishes it/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Publish/ })).toBeNull();
  });

  it('never shows a failed read as an empty queue', async () => {
    answer(() => Promise.reject(new Error('down')));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('Nothing is waiting to be published.')).toBeNull();
  });
});
