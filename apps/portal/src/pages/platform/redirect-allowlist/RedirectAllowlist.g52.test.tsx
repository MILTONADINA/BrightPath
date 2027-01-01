/** G5.2 / INV-VERIFY-191: real operator page and client, transport stub only. */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ runWithStepUp: (_purpose: string, run: () => Promise<unknown>) => run() }),
}));

import RedirectAllowlistPage from './RedirectAllowlistPage';

const empty = { data: { data: [], has_more: false, next_cursor: null } };
const answered = (status: number, code?: string) => ({
  response: { status, data: code ? { error: { code } } : {} },
});
const sentIntent = (call: number) => (api.post.mock.calls[call][1] as { intent_id: string }).intent_id;

async function fill() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RedirectAllowlistPage />
    </QueryClientProvider>,
  );
  await userEvent.type(await screen.findByLabelText(/Allowed origins/), 'https://a.example.org');
  await userEvent.type(screen.getByLabelText(/Why this list changes/), 'first list');
}
const send = () => userEvent.click(screen.getByRole('button', { name: 'Save draft' }));

describe('redirect allowlist save receipt', () => {
  beforeEach(() => {
    api.post.mockReset();
    api.get.mockReset().mockImplementation(async (url: string) =>
      url.endsWith('/in-force') ? { data: { available: false, origins: null } } : empty,
    );
  });

  it.each<[string, unknown]>([
    ['a 500', answered(500)],
    ['a 408', answered(408)],
    ['a lost answer', new Error('Network Error')],
  ])('claims nothing after %s and resends the same intent', async (_name, failure) => {
    api.post.mockRejectedValueOnce(failure).mockResolvedValue({ data: {} });
    await fill();
    await send();
    expect(await screen.findByRole('alert')).toHaveTextContent('The outcome could not be confirmed.');
    expect(screen.queryByText(/Draft saved/)).not.toBeInTheDocument();
    await send();
    expect(await screen.findByText(/Draft saved/)).toBeInTheDocument();
    expect(sentIntent(1)).toBe(sentIntent(0));
  });

  it('states a coded 4xx refusal and mints a new intent for corrected details', async () => {
    api.post
      .mockRejectedValueOnce(answered(422, 'SECURITY.VERSION.INVALID'))
      .mockResolvedValue({ data: {} });
    await fill();
    await send();
    expect(await screen.findByRole('alert')).toHaveTextContent('Every entry must be an exact address');
    await userEvent.type(screen.getByLabelText(/Why this list changes/), ' corrected');
    await send();
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(sentIntent(1)).not.toBe(sentIntent(0));
  });
});
