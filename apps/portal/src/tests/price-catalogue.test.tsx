import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import PriceCataloguePage from '@/pages/platform/price-catalogue/PriceCataloguePage';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'maker' } }) }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ runWithStepUp: (_p: string, act: () => unknown) => act() }),
}));

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const refuse = (status: number, code: string) =>
  Object.assign(new Error(code), {
    isAxiosError: true,
    response: { status, data: { error: { code } } },
  });

async function fillAddOn() {
  api.get.mockReset();
  api.post.mockReset();
  api.get.mockResolvedValue({ data: { operator_id: 'maker', items: [], next_cursor: null } });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PriceCataloguePage />
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByRole('tab', { name: 'Add-ons' }));
  await screen.findByText('Nothing on this page.');
  type(/^Name/, 'SMS pack');
  type(/^Price/, '250.00');
  type(/^Currency/, 'kes');
  type(/^Reason/, 'New');
  return screen.getByRole('button', { name: 'Save draft' });
}

/** G5.2 / INV-VERIFY-191: no saved receipt without a 2xx, and one intent for one content. */
it.each([
  ['a 500', () => refuse(500, 'INTERNAL'), /result is unknown/],
  ['a 408', () => refuse(408, 'REQUEST_TIMEOUT'), /result is unknown/],
  ['a lost answer', () => new Error('Network Error'), /result is unknown/],
  [
    'a coded 409 refusal',
    () => refuse(409, 'SAAS.CATALOGUE.CONFLICT'),
    /conflicts with the catalogue/,
  ],
])('J113 keeps one intent through %s and an undone edit', async (_case, failure, message) => {
  const save = await fillAddOn();
  api.post.mockRejectedValue(failure());
  fireEvent.click(save);
  await screen.findByText(message);
  expect(screen.queryByText(/Draft saved|Published\./)).toBeNull();
  type(/^Price/, '300');
  type(/^Price/, '250.00');
  fireEvent.click(save);
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
  const [first, second] = api.post.mock.calls;
  expect(first[0]).toBe('/platform/price-catalogue');
  expect(first[1]).toMatchObject({ kind: 'ADDON', price: '250.00', currency: 'KES' });
  expect(second[1]).toEqual(first[1]);
  expect(second[2].headers['Idempotency-Key']).toBe(first[1].intent_id);
});
