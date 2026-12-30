/**
 * B1229-AC1 and B1229-AC2 (features/feature-19, Screen Requirements): the
 * reversal screen offers the recorded settlements and the chosen settlement's
 * allocated fees as lists; no record id is typed.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));

import ReversalsPage from './ReversalsPage';

const FIRST = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';
const SECOND = '4f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e22';
const OBLIGATION = '7a2b4c6d-1e3f-4a5b-8c7d-9e0f1a2b3c4d';
const AS_OF = '2026-12-29T00:00:00.000Z';

const money = { amount: '500.00', amount_minor: '50000', currency: 'KES', exponent: 2 };
const row = (id: string, reference: string) => ({
  settlement_id: id,
  kind: 'cash',
  reference,
  payer_ref: OBLIGATION,
  captured_on: '2026-12-01',
  money,
});
const report = (rows: unknown[], next: string | null = null) => ({
  data: {
    as_of: AS_OF,
    source_version: '1',
    cohort_digest: 'd',
    settlement_count: rows.length,
    currency_groups: [],
    untracked_states: [],
    rows,
    next_cursor: next,
    completeness: 'COMPLETE',
  },
});
const emptyPage = { data: { data: [], next_cursor: null, complete: true } };
const allocation = (amount: string) => ({
  id: `a-${amount}`,
  settlement_id: FIRST,
  obligation_id: OBLIGATION,
  kind: 'allocate',
  amount,
  currency: 'KES',
});

const REPORT = '/finance/ledger-reports/settlements';
const serve = (reports: () => Promise<unknown>) =>
  http.get.mockImplementation((path: string) => {
    if (path === REPORT) return reports();
    if (path.endsWith('/allocations')) {
      return Promise.resolve({
        data: { data: path.includes(FIRST) ? [allocation('200.00')] : [], next_cursor: null, complete: true },
      });
    }
    return Promise.resolve(emptyPage);
  });

function wrap(path = '/finance/collection/reversals') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <ReversalsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const payment = () => screen.getByRole('combobox', { name: /^Payment to reverse/ });
const fee = () => screen.getByRole('combobox', { name: /^Fee to unwind/ });

async function fillRest() {
  await userEvent.type(screen.getByLabelText(/Amount to reverse/), '500.00');
  await userEvent.type(screen.getByLabelText(/^Currency/), 'KES');
  await userEvent.type(screen.getByLabelText(/^Reason/), 'Cheque returned unpaid');
}

beforeEach(() => {
  http.get.mockReset();
  http.post.mockReset();
  http.post.mockResolvedValue({ data: { amount: '500.00', currency: 'KES', status: 'requested' } });
});

describe('B1229 reversal pickers', () => {
  it('B1229-AC1 offers recorded settlements by reference and money, and sends the chosen one', async () => {
    serve(() => Promise.resolve(report([row(FIRST, 'RCPT-1'), row(SECOND, 'RCPT-2')])));
    wrap();
    const option = await screen.findByRole('option', { name: 'RCPT-2 · cash · received 2026-12-01 · KES 500.00' });
    expect(screen.queryByRole('textbox', { name: /Settlement/ })).toBeNull();
    await userEvent.selectOptions(payment(), option);
    await fillRest();
    await userEvent.click(screen.getByRole('button', { name: 'Request reversal' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    expect(http.post.mock.calls[0][1]).toMatchObject({ settlement_id: SECOND });
  });

  it('B1229-AC1 keeps a payment preselected by the link when the list fails, says so, and retries', async () => {
    let fail = true;
    serve(() =>
      fail
        ? Promise.reject({ response: { status: 500, data: {}, headers: {} } })
        : Promise.resolve(report([row(FIRST, 'RCPT-1')])),
    );
    wrap(`/finance/collection/reversals?settlement=${FIRST}`);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load. Try again.');
    expect(payment()).toHaveValue(FIRST);
    expect(screen.queryByText('No recorded payments')).toBeNull();
    fail = false;
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    await screen.findByRole('option', { name: /^RCPT-1/ });
    expect(payment()).toHaveValue(FIRST);
  });

  it('B1229-AC1 says when the school release does not offer the list', async () => {
    serve(() =>
      Promise.reject({ response: { status: 404, data: { error: { code: 'RELEASE.OPERATION.DISABLED' } }, headers: {} } }),
    );
    wrap();
    expect(await screen.findByRole('alert')).toHaveTextContent("This is not available in your school's release.");
  });

  it('B1229-AC1 loads more payments under the same as-of cohort', async () => {
    serve(() => Promise.resolve(report([row(FIRST, 'RCPT-1')], FIRST)));
    wrap();
    const more = await screen.findByRole('button', { name: 'Show more payments' });
    serve(() => Promise.resolve(report([row(SECOND, 'RCPT-2')])));
    await userEvent.click(more);
    await screen.findByRole('option', { name: /^RCPT-2/ });
    expect(http.get).toHaveBeenCalledWith(REPORT, { params: { limit: 100, as_of: AS_OF, after: FIRST } });
  });

  it('B1229-AC2 offers the chosen payment’s allocated fees, sends the unwind line, and clears it on a payment change', async () => {
    serve(() => Promise.resolve(report([row(FIRST, 'RCPT-1'), row(SECOND, 'RCPT-2')])));
    wrap();
    await screen.findByRole('option', { name: /^RCPT-1/ });
    expect(screen.queryByRole('textbox', { name: /Fee to unwind/ })).toBeNull();
    await userEvent.selectOptions(payment(), FIRST);
    const line = await screen.findByRole('option', { name: 'Fee reference …1a2b3c4d · KES 200.00 applied' });
    await userEvent.selectOptions(fee(), line);
    await userEvent.selectOptions(payment(), SECOND);
    expect(fee()).toHaveValue('');
    await userEvent.selectOptions(payment(), FIRST);
    await userEvent.selectOptions(fee(), await screen.findByRole('option', { name: /^Fee reference/ }));
    await fillRest();
    await userEvent.type(screen.getByLabelText(/Amount to unwind/), '200.00');
    await userEvent.click(screen.getByRole('button', { name: 'Request reversal' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    expect(http.post.mock.calls[0][1]).toMatchObject({
      settlement_id: FIRST,
      unwind: [{ obligation_id: OBLIGATION, amount: '200.00' }],
    });
  });
});
