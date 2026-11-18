/**
 * FR-007 (BP-GLOBAL-AC-008/009): every collection screen has loading, empty,
 * error-with-request-id, offline, denied/disabled and conflict states, is
 * keyboard operable and names its controls for screen readers.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({
  listFeeDrafts: vi.fn(),
  listDraftVersions: vi.fn(),
  publishFeeDraft: vi.fn(),
  createFeeDraft: vi.fn(),
  updateFeeDraft: vi.fn(),
}));
vi.mock('./collection-api', () => api);

import FeeDraftsPage from './FeeDraftsPage';

const draft = {
  id: 'd1',
  name: 'Tuition',
  version: 3,
  scope: { school_name: 'Leaf School', period: 'Term 1', cohort: 'Grade 4', currency: 'KES', due_rule: 'Calendar day 10' },
  amount: { amount: '15000.00', currency: 'KES' },
  ambiguities: [] as string[],
  updated_at: '2026-11-01T00:00:00Z',
};

const httpError = (status: number, code: string, requestId = 'req-123') => ({
  response: { status, data: { error: { code } }, headers: { 'x-request-id': requestId } },
});

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  online.value = true;
  Object.values(api).forEach((fn) => fn.mockReset());
  api.listDraftVersions.mockResolvedValue({ items: [], next_cursor: null, complete: true });
});

describe('FR-007 FeeDraftsPage states', () => {
  it('shows a named loading state, then an empty state', async () => {
    let resolve!: (v: unknown) => void;
    api.listFeeDrafts.mockReturnValue(new Promise((r) => (resolve = r)));
    wrap(<FeeDraftsPage />);
    expect(screen.getByRole('status', { name: 'Loading fee drafts' })).toBeInTheDocument();
    resolve({ items: [], next_cursor: null, complete: true });
    expect(await screen.findByText('No fee drafts yet')).toBeInTheDocument();
  });

  it('shows an error with the request id for support', async () => {
    api.listFeeDrafts.mockRejectedValue(httpError(500, 'INTERNAL', 'req-abc'));
    wrap(<FeeDraftsPage />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load');
    expect(alert).toHaveTextContent('req-abc');
  });

  it('shows denied and disabled states without a retry action', async () => {
    api.listFeeDrafts.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    const { unmount } = wrap(<FeeDraftsPage />);
    const denied = await screen.findByRole('alert');
    expect(denied).toHaveTextContent('Not permitted');
    expect(within(denied).queryByRole('button')).toBeNull();
    unmount();
    api.listFeeDrafts.mockRejectedValue(httpError(503, 'RELEASE_AUTHORITY_UNAVAILABLE'));
    wrap(<FeeDraftsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Not enabled');
  });

  it('shows the offline banner and disables every action; nothing is sent', async () => {
    online.value = false;
    api.listFeeDrafts.mockResolvedValue({ items: [draft], next_cursor: null, complete: true });
    wrap(<FeeDraftsPage />);
    expect(screen.getByText('You are offline')).toBeInTheDocument();
    expect(screen.getByText(/Nothing is saved, queued or sent/)).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: /Tuition/ }));
    expect(screen.getByRole('button', { name: 'Publish version' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Edit draft' })).toBeDisabled();
    expect(api.publishFeeDraft).not.toHaveBeenCalled();
  });

  it('shows the scope summary with currency and the freeze warning in the publish dialog', async () => {
    api.listFeeDrafts.mockResolvedValue({ items: [draft], next_cursor: null, complete: true });
    wrap(<FeeDraftsPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Tuition/ }));
    expect(screen.getByText('Term 1')).toBeInTheDocument();
    expect(screen.getByLabelText('15000.00 K E S')).toHaveTextContent(/^KES 15.000.00$/);
    await userEvent.click(screen.getByRole('button', { name: 'Publish version' }));
    const dialog = await screen.findByRole('dialog', { name: 'Publish this fee version?' });
    expect(dialog).toHaveTextContent('Publishing freezes this fee for Term 1.');
    expect(dialog).toHaveTextContent('This version will be frozen');
    expect(dialog).toHaveTextContent('Existing invoices do not change.');
  });

  it('shows the conflict state when another session already published', async () => {
    api.listFeeDrafts.mockResolvedValue({ items: [draft], next_cursor: null, complete: true });
    api.publishFeeDraft.mockRejectedValue(httpError(409, 'FINANCE.FEE.PUBLISH_CONFLICT', 'req-409'));
    wrap(<FeeDraftsPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Tuition/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Publish version' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Publish and freeze' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Changed by someone else');
    expect(alert).toHaveTextContent('req-409');
    expect(screen.getByRole('button', { name: 'Publish and freeze' })).toBeDisabled();
  });

  it('blocks publication while the server reports an ambiguity', async () => {
    api.listFeeDrafts.mockResolvedValue({
      items: [{ ...draft, ambiguities: ['Choose which discount applies first.'] }],
      next_cursor: null,
      complete: true,
    });
    wrap(<FeeDraftsPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Tuition/ }));
    expect(screen.getByText('Choose which discount applies first.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish version' })).toBeDisabled();
  });

  it('is operable by keyboard alone', async () => {
    api.listFeeDrafts.mockResolvedValue({ items: [draft], next_cursor: null, complete: true });
    wrap(<FeeDraftsPage />);
    await screen.findByRole('button', { name: /Tuition/ });
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole('button', { name: 'New fee draft' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: /Tuition/ })).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit draft' })).toBeInTheDocument());
  });

  it('validates the editor without defaulting any scope field', async () => {
    api.listFeeDrafts.mockResolvedValue({ items: [], next_cursor: null, complete: true });
    wrap(<FeeDraftsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'New fee draft' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(screen.getByText('Currency code (3 letters) is required.')).toBeInTheDocument();
    expect(screen.getByText('Learner group is required.')).toBeInTheDocument();
    expect(api.createFeeDraft).not.toHaveBeenCalled();
  });
});
