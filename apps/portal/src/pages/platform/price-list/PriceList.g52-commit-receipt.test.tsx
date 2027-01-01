/** G5.2 / INV-VERIFY-191: the real price list page and client; transport stub only. */
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import PriceListPage from './PriceListPage';
import './price-list-api';

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ requestStepUp: async () => true }),
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: state.get, post: state.post } }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({
    status: 'ready', admitted: new Set(['platform.pricing.version.list']), fetchedAt: Date.now(),
  }),
}));
vi.mock('@/components/navigation/capability-projection/capabilityProjectionStore', () => ({
  isProjectionStale: () => false,
}));

const draft = {
  id: 'draft-row', kind: 'price_list', state: 'draft', effective_at: '2090-01-01T00:00:00.000Z',
  payload: {}, drafted_at: '2025-12-01T00:00:00.000Z', approved_at: null, version_id: null,
};
const answered = (status: number, code?: string) =>
  ({ response: { status, data: code ? { error: { code } } : {} } });
const unknownAnswers: [string, unknown][] = [
  ['a 503', answered(503)],
  ['a 408', answered(408)],
  ['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
];
const UNKNOWN = 'The outcome is not known.';

async function openApproval() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><PriceListPage /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole('button', { name: /^Approve draft/ }));
  return screen.findByRole('dialog');
}
const approve = (dialog: HTMLElement) =>
  fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));

beforeEach(() => {
  state.post.mockReset();
  state.get.mockReset().mockResolvedValue({ data: { items: [draft], next_cursor: null } });
});

describe('price list write receipt (FR-032)', () => {
  it.each(unknownAnswers)('%s is an unknown outcome retried under the same intent', async (_name, failure) => {
    state.post.mockRejectedValueOnce(failure).mockResolvedValue({ data: draft });
    const dialog = await openApproval();
    approve(dialog);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(UNKNOWN);
    approve(dialog);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const [first, second] = state.post.mock.calls;
    expect(second[1]).toEqual(first[1]);
  });

  it('a coded 409 is a refusal, never an unknown outcome and never saved', async () => {
    state.post.mockRejectedValueOnce(answered(409, 'PRICING.WRITE.REFUSED'));
    const dialog = await openApproval();
    approve(dialog);
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('The request did not complete.');
    expect(alert).not.toHaveTextContent(UNKNOWN);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
