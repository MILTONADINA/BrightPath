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

it('J113 keeps one intent for one add-on through a lost answer and an undone edit', async () => {
  api.get.mockResolvedValue({ data: { operator_id: 'maker', items: [], next_cursor: null } });
  api.post.mockRejectedValue(new Error('lost'));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PriceCataloguePage />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('tab', { name: 'Add-ons' }));
  await screen.findByText('Nothing on this page.');
  type(/^Name/, 'SMS pack');
  type(/^Price/, '250.00');
  type(/^Currency/, 'kes');
  type(/^Reason/, 'New');
  const save = screen.getByRole('button', { name: 'Save draft' });
  fireEvent.click(save);
  await screen.findByText(/result is unknown/);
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
