/**
 * PPR-AC12 (R-11): the school picks a bill from the server list, publishes its
 * quote and starts the payment; a failed read is never shown as empty; the
 * entry appears only for a holder of the grant.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));

import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import PlatformPaymentsPage from './PlatformPaymentsPage';

const PAYMENT = '11111111-1111-4111-8111-111111111111';
const bill = {
  school_id: '33333333-3333-4333-8333-333333333333',
  school_name: 'Hill School',
  invoice_id: '44444444-4444-4444-8444-444444444444',
  invoice_number: 'INV-7',
  due_date: '2027-01-31',
  currency: 'KES',
  due_minor: '150000',
  payment_id: null,
};
const status = (over: object = {}) => ({
  payment_id: PAYMENT,
  status: 'not_started',
  provider: 'mpesa',
  currency: 'KES',
  amount_minor: '150000',
  settlement: null,
  reconciliation_required: false,
  operator_action_required: false,
  available: true,
  ...over,
});

const renderPage = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PlatformPaymentsPage />
    </QueryClientProvider>
  );

beforeEach(() => {
  http.get.mockReset();
  http.post.mockReset();
});

describe('PlatformPaymentsPage', () => {
  it('publishes the picked bill and sends the M-Pesa prompt', async () => {
    http.get.mockImplementation((path: string) =>
      Promise.resolve({ data: path === '/platform-payment-bills' ? { items: [bill] } : status() })
    );
    http.post.mockImplementation((path: string) =>
      Promise.resolve({ data: status(path.endsWith('/start') ? { status: 'pending' } : {}) })
    );
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /INV-7 · Hill School/ }));
    await userEvent.type(await screen.findByLabelText('M-Pesa phone number'), '254700000000');
    await userEvent.click(screen.getByRole('button', { name: 'Send M-Pesa prompt' }));
    expect(
      await screen.findByText(/KES 1500.00 · Waiting for the payment provider/)
    ).toBeInTheDocument();
    const [publish, start] = http.post.mock.calls;
    expect(publish[0]).toBe(
      `/platform-payment-bills/${bill.invoice_id}/schools/${bill.school_id}/quote`
    );
    expect(publish[1]).toEqual({ intent_id: publish[2].headers['Idempotency-Key'] });
    expect(start[0]).toBe(`/platform-payments/${PAYMENT}/start`);
    expect(start[1]).toMatchObject({ phone_number: '254700000000' });
  });

  it('says not available and offers no start when no provider account exists', async () => {
    http.get.mockImplementation((path: string) =>
      Promise.resolve({
        data:
          path === '/platform-payment-bills'
            ? { items: [{ ...bill, payment_id: PAYMENT }] }
            : status({ available: false }),
      })
    );
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /INV-7/ }));
    expect(await screen.findByText(/Online payment is not available/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send M-Pesa prompt' })).not.toBeInTheDocument();
  });

  it('keeps one intent for one content through a refusal and another bill', async () => {
    const other = {
      ...bill,
      invoice_id: '55555555-5555-4555-8555-555555555555',
      invoice_number: 'INV-8',
    };
    http.get.mockResolvedValue({ data: { items: [bill, other] } });
    http.post.mockRejectedValue({ response: { status: 403, data: {} } });
    renderPage();
    for (const name of [/INV-7/, /INV-8/, /INV-7/]) {
      await userEvent.click(await screen.findByRole('button', { name }));
      await screen.findByRole('alert');
    }
    const keys = http.post.mock.calls.map((call) => call[2].headers['Idempotency-Key']);
    expect(keys[2]).toBe(keys[0]);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('shows a failed list as an error with a retry, never as empty', async () => {
    http.get.mockRejectedValue({ response: { status: 500, data: {} } });
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No invoice is due.')).not.toBeInTheDocument();
  });

  it('shows the entry to a holder of the grant only', () => {
    const items = [{ label: 'Pay BrightPath', href: '/finance/platform-payments' }];
    const shown = (ids: string[]) =>
      filterNavigation(
        items,
        { status: 'ready', admitted: new Set(ids), fetchedAtMs: 5 },
        { nowMs: 10 }
      ).items;
    expect(shown(['platform.payment.school_start'])).toHaveLength(1);
    expect(shown(['BP-FEE-ITEM-001'])).toHaveLength(0);
  });
});
