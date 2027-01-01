import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import PriceListPage from './PriceListPage';

const state = vi.hoisted(() => ({
  get: vi.fn(), post: vi.fn(), stepUp: vi.fn(), admitted: new Set<string>(),
}));
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ requestStepUp: state.stepUp }) }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: state.get, post: state.post } }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: state.admitted, fetchedAt: Date.now() }),
}));
vi.mock('@/components/navigation/capability-projection/capabilityProjectionStore', () => ({
  isProjectionStale: () => false,
}));

const version = (over: Record<string, unknown>) => ({
  id: 'row', kind: 'trial_terms', state: 'approved', effective_at: '2026-01-01T00:00:00.000Z',
  payload: { length_days: 30, sms_allowance: 7 }, drafted_by: 'a', drafted_at: '2025-12-01T00:00:00.000Z',
  approved_by: 'b', approved_at: '2025-12-02T00:00:00.000Z', version_id: 'version-current', ...over,
});
const draft = version({
  id: 'draft-row', state: 'draft', effective_at: '2090-01-01T00:00:00.000Z', approved_by: null,
  approved_at: null, version_id: null, payload: { length_days: 14, sms_allowance: 5 },
});
const scheduled = version({ id: 'later-row', version_id: 'version-later', effective_at: '2091-01-01T00:00:00.000Z' });
const page = (items: unknown[], next: string | null = null) => ({
  data: { items, next_cursor: next, pagination: 'LIVE_KEYSET' },
});
function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><PriceListPage /></QueryClientProvider>);
}
async function chooseTrialTerms() {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'What to publish' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Trial terms' }));
}

beforeEach(() => {
  state.get.mockReset();
  state.post.mockReset();
  state.stepUp.mockReset().mockResolvedValue(true);
  state.admitted = new Set(['platform.pricing.version.list']);
});

describe('operator price list screen (P8-60)', () => {
  it('shows nothing and reads nothing without the operator authority', () => {
    state.admitted = new Set();
    open();
    expect(screen.getByRole('alert')).toHaveTextContent('not available for this account');
    expect(state.get).not.toHaveBeenCalled();
  });

  it('never shows a failed read as no versions, and retries', async () => {
    state.get.mockRejectedValueOnce(new Error('synthetic')).mockResolvedValue(page([]));
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No versions yet.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No versions yet.')).toBeInTheDocument();
  });

  it('reads every page before offering an approval', async () => {
    state.get.mockResolvedValueOnce(page([draft], 'row-1')).mockResolvedValueOnce(page([scheduled]));
    open();
    expect(await screen.findAllByRole('listitem')).toHaveLength(2);
    expect(state.get.mock.calls[1][1]).toEqual({ params: { kind: 'price_list', limit: 100, cursor: 'row-1' } });
  });

  it('drafts trial terms from the newest approved version, with no identifier typed', async () => {
    state.get.mockResolvedValue(page([version({})]));
    state.post.mockResolvedValue({ data: draft });
    open();
    await chooseTrialTerms();
    fireEvent.click(await screen.findByRole('button', { name: 'New draft' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/^Trial length in days/)).toHaveValue(30);
    fireEvent.change(within(dialog).getByLabelText(/^Trial length in days/), { target: { value: '21' } });
    fireEvent.change(within(dialog).getByLabelText(/^Takes effect/), { target: { value: '2090-05-01T10:00' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    const [url, body] = state.post.mock.calls[0];
    expect(url).toBe('/platform/pricing/versions');
    expect(body).toEqual({
      kind: 'trial_terms', effective_at: new Date('2090-05-01T10:00').toISOString(),
      intent_id: expect.any(String), terms: { length_days: 21, sms_allowance: 7 },
    });
  });

  it('approves a listed draft, naming the versions it replaces, and says who must approve', async () => {
    state.get.mockResolvedValue(page([version({}), draft, scheduled]));
    state.post
      .mockRejectedValueOnce({ response: { data: { error: { details: { reason: 'same_person' } } } } })
      .mockResolvedValue({ data: draft });
    open();
    await chooseTrialTerms();
    fireEvent.click(await screen.findByRole('button', { name: /^Approve draft/ }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('replaces 1 scheduled version');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
    expect(await within(dialog).findByRole('alert'))
      .toHaveTextContent('A different operator must approve this draft.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(2));
    const [first, second] = state.post.mock.calls;
    expect(first[0]).toBe('/platform/pricing/versions/draft-row/approve');
    expect(first[1]).toEqual({ intent_id: expect.any(String), supersedes_version_ids: ['version-later'] });
    expect(second[1]).toEqual(first[1]);
  });

  it('keeps price amounts as whole minor-unit text', async () => {
    const price = { currency: 'KES', period: 'term', unit_minor: '12345', minimum_minor: '100',
      prepaid: true, all_modules: true, setup_fee_minor: '0', sms_pricing: 'at_cost' };
    state.get.mockResolvedValue(page([version({
      kind: 'price_list', payload: { KENYA: price, AFRICA: price, WORLD: price },
    })]));
    state.post.mockResolvedValue({ data: draft });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'New draft' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^KENYA price per student/), { target: { value: '12400' } });
    fireEvent.change(within(dialog).getByLabelText(/^Takes effect/), { target: { value: '2090-05-01T10:00' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post.mock.calls[0][1].prices).toEqual({
      KENYA: { ...price, unit_minor: '12400' }, AFRICA: price, WORLD: price,
    });
  });

  it('says who may approve while a draft waits for the second operator (FR-032)', async () => {
    state.get.mockResolvedValue(page([draft]));
    open();
    expect(await screen.findByRole('listitem')).toHaveTextContent(
      'Only a different operator, named on the signed operator roster to approve prices '
      + 'and holding a live platform operator grant, can approve this draft.',
    );
  });

  it('says who may use the price list when the server refuses the person, never a load failure', async () => {
    state.get.mockRejectedValue({ response: { data: { error: { code: 'LIFECYCLE.OPERATION.NOT_GRANTED' } } } });
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only an operator named on the signed operator roster and holding a live platform operator grant',
    );
    expect(screen.queryByText('Could not load. Try again.')).not.toBeInTheDocument();
    expect(screen.queryByText('No versions yet.')).not.toBeInTheDocument();
    // A first write records a newly installed roster, so drafting stays offered.
    expect(screen.getByRole('button', { name: 'New draft' })).toBeInTheDocument();
  });

  it('confirms identity before a draft or an approval, and sends nothing when cancelled', async () => {
    state.get.mockResolvedValue(page([draft]));
    state.stepUp.mockResolvedValue(false);
    open();
    fireEvent.click(await screen.findByRole('button', { name: /^Approve draft/ }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
    expect(await within(dialog).findByRole('alert'))
      .toHaveTextContent('Confirmation cancelled or unavailable. Nothing was sent.');
    expect(state.stepUp).toHaveBeenCalledWith('PLATFORM_TENANT_LIFECYCLE');
    expect(state.post).not.toHaveBeenCalled();
  });

  it('offers approval of the newest draft only (FR-032)', async () => {
    const older = version({ ...draft, id: 'older', drafted_at: '2025-11-01T00:00:00.000Z' });
    const newest = version({ ...draft, id: 'newest', drafted_at: '2025-12-20T00:00:00.000Z' });
    state.get.mockResolvedValue(page([older, newest]));
    state.post.mockResolvedValue({ data: draft });
    open();
    const rows = await screen.findAllByRole('listitem');
    expect(within(rows[0]).queryByRole('button', { name: /^Approve draft/ })).not.toBeInTheDocument();
    expect(rows[0]).toHaveTextContent('A newer draft exists, so this one cannot be approved.');
    fireEvent.click(within(rows[1]).getByRole('button', { name: /^Approve draft/ }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post.mock.calls[0][0]).toBe('/platform/pricing/versions/newest/approve');
  });

  it('keeps one intent for one content through a lost answer, an undone edit and reopening', async () => {
    state.get.mockResolvedValue(page([version({})]));
    state.post.mockRejectedValue(new Error('lost'));
    open();
    await chooseTrialTerms();
    const send = async (days: string[]) => {
      fireEvent.click(await screen.findByRole('button', { name: 'New draft' }));
      const dialog = await screen.findByRole('dialog');
      for (const value of days) {
        fireEvent.change(within(dialog).getByLabelText(/^Trial length in days/), { target: { value } });
      }
      fireEvent.change(within(dialog).getByLabelText(/^Takes effect/), { target: { value: '2090-05-01T10:00' } });
      const sent = state.post.mock.calls.length;
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save draft' }));
      await waitFor(() => expect(state.post).toHaveBeenCalledTimes(sent + 1));
      await within(dialog).findByRole('alert');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    };
    await send(['21']);
    await send(['25', '21']);
    await send(['25']);
    const ids = state.post.mock.calls.map(([, body]) => body.intent_id);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
  });
});
