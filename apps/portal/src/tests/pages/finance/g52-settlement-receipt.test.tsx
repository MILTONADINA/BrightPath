/**
 * G5.2 / checklist 129 (finance): the manual settlement screen
 * (/finance/adjustments/settlements/new, BP-FIN-MANUAL-SETTLEMENT-001) shows
 * "Settlement recorded" only after the server's 2xx. A lost response or a 5xx
 * is "Result unknown" (it may have been recorded), and the retry reuses the
 * same Idempotency-Key. A tab loss while recording never comes back as
 * recorded. Real page, real finance client and classifier; only the HTTP
 * client is mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RecordSettlementPage from '@/pages/finance/adjustments/RecordSettlementPage';
import { fetchStudentsForStatements } from '@/lib/api/financial/statement-students';
import { IDS, settlement, statementStudents } from '@/tests/features/feature-18/fr-007-fixtures';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));
vi.mock('@/lib/api/financial/statement-students', () => ({
  fetchStudentsForStatements: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => '99999999-9999-4999-8999-999999999999' }),
}));

const RECORDED = { name: 'Settlement recorded' };
const networkDrop = { message: 'Network Error' };
const badGateway = { response: { status: 502, headers: {}, data: {} } };
const requestTimeout = { response: { status: 408, headers: {}, data: { error: { code: 'REQUEST_TIMEOUT' } } } };

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

const keyOf = (call: unknown[]) => (call[2] as { headers: Record<string, string> }).headers['Idempotency-Key'];
const page = () => render(<RecordSettlementPage />, { wrapper: MemoryRouter });

async function fillAndCheck(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(screen.getByLabelText(/^Method/), 'cash');
  await user.type(screen.getByLabelText(/^Cash receipt number/), 'RCPT-0042');
  await user.type(screen.getByLabelText(/^Date received/), '2026-11-10');
  await user.selectOptions(screen.getByLabelText(/^Currency/), 'KES');
  await user.type(screen.getByLabelText(/^Amount received/), '1500');
  await user.type(screen.getByLabelText(/^Payer name/), 'Amina Otieno');
  await user.selectOptions(await screen.findByLabelText(/^Learner/), IDS.student);
  await user.type(screen.getByLabelText(/^Custody evidence reference/), 'CASHBOOK-12');
  await user.click(screen.getByRole('button', { name: 'Check details' }));
  expect(await screen.findByRole('form', { name: 'Confirm settlement' })).toBeInTheDocument();
}

describe('G5.2 manual settlement: recorded only with the server receipt', () => {
  beforeEach(() => {
    Object.values(http).forEach((fn) => fn.mockReset());
    vi.mocked(fetchStudentsForStatements).mockResolvedValue(statementStudents);
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => true });
  });

  it('shows no recorded state while the POST awaits its 2xx, then the server record', async () => {
    const user = userEvent.setup();
    const reply = deferred<{ data: typeof settlement }>();
    http.post.mockReturnValueOnce(reply.promise);
    page();
    expect(screen.getByTestId('settlement-unsaved-notice')).toHaveTextContent(
      'Closing or reloading this tab, or losing this device, loses them.',
    );
    await fillAndCheck(user);
    await user.click(screen.getByRole('button', { name: 'Record settlement' }));
    expect(await screen.findByText(/Not recorded until the server confirms it/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', RECORDED)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record settlement' })).toBeDisabled();
    await act(async () => { reply.resolve({ data: settlement }); });
    expect(await screen.findByRole('heading', RECORDED)).toBeInTheDocument();
    expect(screen.getByText(IDS.settlement)).toBeInTheDocument();
    expect(screen.queryByTestId('settlement-unsaved-notice')).not.toBeInTheDocument();
  });

  it.each([
    ['a network drop with no response', networkDrop],
    ['a 502 from the gateway', badGateway],
    ['a coded 408 request timeout', requestTimeout],
  ])('%s is "Result unknown" (may have been recorded) and the retry reuses the key', async (_label, failure) => {
    const user = userEvent.setup();
    http.post.mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: settlement });
    page();
    await fillAndCheck(user);
    await user.click(screen.getByRole('button', { name: 'Record settlement' }));
    expect(await screen.findByText('Result unknown')).toBeInTheDocument();
    expect(screen.getByText(/may or may not have been recorded/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', RECORDED)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again with the same details' }));
    expect(await screen.findByRole('heading', RECORDED)).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledTimes(2);
    expect(keyOf(http.post.mock.calls[1])).toBe(keyOf(http.post.mock.calls[0]));
    expect(http.post.mock.calls[1][1].intent_id).toBe(http.post.mock.calls[0][1].intent_id);
  });

  it('a tab loss while recording never comes back as recorded', async () => {
    const user = userEvent.setup();
    const reply = deferred<{ data: typeof settlement }>();
    http.post.mockReturnValueOnce(reply.promise);
    const first = page();
    await fillAndCheck(user);
    await user.click(screen.getByRole('button', { name: 'Record settlement' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));
    first.unmount();
    await act(async () => { reply.resolve({ data: settlement }); });
    page();
    expect(screen.queryByRole('heading', RECORDED)).not.toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'Settlement details' })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Cash receipt number|^Reference/)).toHaveValue('');
    expect(screen.getByTestId('settlement-unsaved-notice')).toHaveTextContent(
      'entering the same reference again is refused when it was already recorded',
    );
  });
});
