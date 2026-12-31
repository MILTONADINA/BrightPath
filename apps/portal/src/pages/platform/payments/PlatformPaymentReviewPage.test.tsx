/**
 * H-1: the operator drafts an exit picking the invoice from the server's list,
 * and the drafter cannot approve their own draft.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'operator-1' } }) }));

import PlatformPaymentReviewPage from './PlatformPaymentReviewPage';

const PAYMENT = '11111111-1111-4111-8111-111111111111';
const INVOICE = '44444444-4444-4444-8444-444444444444';
const page = (held: object) => ({
  data: {
    next_cursor: null,
    items: [
      {
        payment_id: PAYMENT,
        tenant_id: 't',
        school_id: 's',
        provider: 'stripe',
        currency: 'USD',
        amount_minor: '10000',
        status: 'indeterminate',
        held: {
          offer: 'apply',
          exit: null,
          invoices: [{ invoice_id: INVOICE, invoice_number: 'INV-9', outstanding_minor: '10000' }],
          ...held,
        },
      },
    ],
  },
});

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PlatformPaymentReviewPage />
    </QueryClientProvider>,
  );

beforeEach(() => {
  http.get.mockReset();
  http.post.mockReset();
});

describe('PlatformPaymentReviewPage', () => {
  it('drafts an apply with the picked invoice', async () => {
    http.get.mockResolvedValue(page({}));
    http.post.mockResolvedValue({ data: { exit_id: 'e' } });
    renderPage();
    await userEvent.click(await screen.findByLabelText('Exit'));
    await userEvent.click(await screen.findByRole('option', { name: 'Apply to an invoice' }));
    await userEvent.click(screen.getByLabelText('Invoice'));
    await userEvent.click(await screen.findByRole('option', { name: /INV-9/ }));
    await userEvent.type(screen.getByLabelText('Reason'), 'paid twice');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    const [path, body] = http.post.mock.calls[0];
    expect(path).toBe(`/platform/payments/${PAYMENT}/held-exits`);
    expect(body).toMatchObject({ exit: 'apply', invoice_id: INVOICE, reason: 'paid twice' });
  });

  it('does not let the drafter approve', async () => {
    http.get.mockResolvedValue(
      page({
        exit: {
          exit_id: 'e',
          exit: 'return_owed',
          invoice_id: null,
          reason: 'why',
          drafted_by: 'operator-1',
          approved_by: null,
          provider_return_ref: null,
        },
      }),
    );
    renderPage();
    expect(await screen.findByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByText('A second operator must approve your draft.')).toBeInTheDocument();
  });

  it('shows a failed read as an error, never as nothing to review', async () => {
    http.get.mockRejectedValue({ response: { status: 500, data: {} } });
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No payment needs review.')).not.toBeInTheDocument();
  });
});
