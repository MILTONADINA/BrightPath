/** Feature 36 J135: the feature list section drafts and publishes by two people. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PlanFeatureCatalogSection } from '@/pages/platform/PlanFeatureCatalogSection';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ runWithStepUp: (_p: string, run: () => unknown) => run() }),
}));

const row = (over: Record<string, unknown>) => ({
  id: 'd1', feature_key: 'fees.sms', name: 'SMS', description: null, is_active: true, reason: 'r',
  drafted_by: 'other', drafted_at: '2027-01-01T00:00:00Z', published_by: null, published_at: null,
  newest: true, ...over,
});
const answer = (items: unknown[]) => ({ data: { operator_id: 'me', items, next_cursor: null } });
const show = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <PlanFeatureCatalogSection actor="me" />
  </QueryClientProvider>,
);
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: label }), { target: { value } });

describe('plan feature list section', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); });

  it('offers Publish only for another operator’s newest draft', async () => {
    get.mockResolvedValue(answer([
      row({}),
      row({ id: 'd2', feature_key: 'mine', drafted_by: 'me' }),
      row({ id: 'd3', feature_key: 'old', newest: false }),
    ]));
    show();
    expect(await screen.findByRole('button', { name: 'Publish feature fees.sms' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Publish feature/ })).toHaveLength(1);
  });

  it('keeps one intent for one content through a lost answer', async () => {
    get.mockResolvedValue(answer([]));
    post.mockRejectedValue(new Error('lost'));
    show();
    await screen.findByText('No feature drafts on this page.');
    type(/feature key/, 'fees.sms');
    type(/Feature name/, 'SMS');
    type(/Why this change/, 'Paid');
    const save = screen.getByRole('button', { name: 'Save feature draft' });
    fireEvent.click(save);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });

  it('keeps the intent when an edit is undone, and takes a new one for other content', async () => {
    get.mockResolvedValue(answer([]));
    post.mockRejectedValue(new Error('lost'));
    show();
    await screen.findByText('No feature drafts on this page.');
    type(/feature key/, 'fees.sms');
    type(/Feature name/, 'SMS');
    type(/Why this change/, 'Paid');
    const save = screen.getByRole('button', { name: 'Save feature draft' });
    const send = async (times: number) => {
      await waitFor(() => expect(save).toBeEnabled());
      fireEvent.click(save);
      await waitFor(() => expect(post).toHaveBeenCalledTimes(times));
    };
    await send(1);
    type(/Feature name/, 'SMS reminders');
    await send(2);
    type(/Feature name/, 'SMS');
    await send(3);
    const [first, other, again] = post.mock.calls.map((call) => call[1].intent_id);
    expect(other).not.toBe(first);
    expect(again).toBe(first);
  });

  it('changes a listed feature without typing its key', async () => {
    get.mockResolvedValue(answer([row({ published_by: 'x' })]));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Change feature fees.sms' }));
    const key = screen.getByRole('textbox', { name: /feature key/ });
    expect(key).toBeDisabled();
    expect(key).toHaveValue('fees.sms');
  });
});
