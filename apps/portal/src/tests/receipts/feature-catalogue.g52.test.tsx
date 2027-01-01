/**
 * INV-VERIFY-191 (G5.2) for the feature catalogue save: a 5xx, a 408, a lost
 * answer and a coded 4xx refusal each keep the intent, so the retry is the same
 * request; only a confirmed save lets the next one mint its own.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post,
    get: vi.fn().mockResolvedValue({ data: { operator_id: 'maker', items: [], next_cursor: null } }),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'maker' } }) }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ runWithStepUp: (_purpose: string, run: () => unknown) => run() }),
}));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import FeatureCatalogue from '@/pages/platform/FeatureCatalogue';

const failed = (status: number, code?: string) =>
  Object.assign(new Error(`HTTP ${status}`), {
    isAxiosError: true,
    response: { status, data: { error: { code } } },
  });

const saved = {
  id: 'draft-1', key: 'generated', version: 1, latest: true, price_minor: null, currency: null,
  action: 'OFFER', name: 'Reports', description: null, kind: 'Module', reason: 'Add it',
  drafted_by: 'maker', drafted_at: 'today', published_by: null, published_at: null,
};

const type = (name: RegExp, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });

describe('G5.2 feature catalogue save', () => {
  it.each([
    ['a 503 answer', () => failed(503)],
    ['a 408 answer', () => failed(408)],
    ['a lost answer', () => new Error('Network Error')],
    ['a coded 409 refusal', () => failed(409, 'SAAS.FEATURE.CONFLICT')],
  ])('keeps the intent after %s and mints a new one only after success', async (_case, failure) => {
    post.mockReset();
    post.mockRejectedValueOnce(failure()).mockResolvedValue({ data: saved });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><FeatureCatalogue /></QueryClientProvider>);
    await screen.findByText('No features on this page.');
    const fill = () => {
      type(/^name/i, 'Reports');
      type(/kind/i, 'Module');
      type(/reason/i, 'Add it');
    };
    const press = async (calls: number) => {
      const button = screen.getByRole('button', { name: 'Save draft' });
      await waitFor(() => expect(button).toHaveProperty('disabled', false));
      fireEvent.click(button);
      await waitFor(() => expect(post).toHaveBeenCalledTimes(calls));
    };
    const keys = () => post.mock.calls.map(([, , options]) => options.headers['Idempotency-Key']);
    fill();
    await press(1);
    await screen.findByRole('alert');
    await press(2);
    await screen.findByText(/Draft saved/);
    expect(keys()[1]).toBe(keys()[0]);
    await screen.findByText('No features on this page.');
    fill();
    await press(3);
    expect(keys()[2]).not.toBe(keys()[0]);
  });
});
