import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toHaveNoViolations } from 'jest-axe';
import { runAxe } from '@/tests/setup/axe-helper';
import { formatMinorUnits } from '@/lib/api/library/fines-appeals';

expect.extend(toHaveNoViolations);

const api = vi.hoisted(() => ({
  assessLibraryFine: vi.fn(),
  fileLibraryFineAppeal: vi.fn(),
  decideLibraryFineAppeal: vi.fn(),
}));
const reads = vi.hoisted(() => ({
  fetchFineObligationsPage: vi.fn(),
  fetchFineAppealsPage: vi.fn(),
}));
let online = true;

vi.mock('@/lib/api/library/reads', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/library/reads')>()),
  ...reads,
}));
vi.mock('@/lib/api/library/fines-appeals', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/library/fines-appeals')>()),
  ...api,
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));

import LibraryFinesAppeals from '@/pages/library/LibraryFinesAppeals';

const LOAN = '44444444-4444-4444-8444-444444444444';
const FINE = '55555555-5555-4555-8555-555555555555';
const APPEAL = '66666666-6666-4666-8666-666666666666';
const POLICY = '77777777-7777-4777-8777-777777777777';
const fine = (amount_minor: string, currency: string, id = FINE) => ({
  id,
  status: 'pending',
  obligation: { amount_minor, currency, policy_version_id: POLICY },
});
const appeal = (over: object = {}) => ({
  id: APPEAL, fine_id: FINE, status: 'open', timely: true, filed_on: '2026-11-10', decided_on: null, decision_reason: null, ...over,
});
const page = <T,>(rows: T[], over: object = {}) => ({ rows, nextCursor: null, total: rows.length, ...over });
const obligation = (over: object = {}) => ({
  id: 'o1', fine_id: FINE, source_kind: 'loan', source_id: LOAN, amount: '12.50', currency: 'KES',
  policy_version: 3, fine_status: 'pending', remaining_headroom: '37.50', created_at: '2026-11-10T08:00:00Z', ...over,
});
const appealRead = (over: object = {}) => ({
  id: APPEAL, fine_id: FINE, filed_on: '2026-11-10', timely: true, reason: 'Returned on time', disputed_amount: '12.50',
  currency: 'KES', status: 'open', decided_on: null, decision_reason: null, appeal_window_ends_on: '2026-11-15', ...over,
});
const httpError = (status: number, code: string, requestId?: string) => ({
  response: { status, data: { error: { code } }, headers: requestId ? { 'x-request-id': requestId } : {} },
});

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LibraryFinesAppeals />
    </QueryClientProvider>,
  );
}

function assessSection() {
  return screen.getByRole('heading', { name: 'Assess a fine' }).parentElement as HTMLElement;
}

function assess(amount = '50.00', currency = 'KES') {
  const section = assessSection();
  fireEvent.change(within(section).getByLabelText('Loan reference'), { target: { value: LOAN } });
  fireEvent.change(within(section).getByLabelText('Amount'), { target: { value: amount } });
  fireEvent.change(within(section).getByLabelText('Currency code'), { target: { value: currency } });
  fireEvent.click(within(section).getByRole('button', { name: 'Assess fine' }));
  return section;
}

beforeEach(() => {
  online = true;
  Object.values(api).forEach((fn) => fn.mockReset());
  Object.values(reads).forEach((fn) => fn.mockReset());
  reads.fetchFineObligationsPage.mockResolvedValue(page([]));
  reads.fetchFineAppealsPage.mockResolvedValue(page([]));
});

describe('FR-006 fines and appeals states', () => {
  it('FR-006 empty history and empty server lists each say so', async () => {
    renderView();
    expect(screen.getByText('No fines or appeals on this screen yet')).toBeTruthy();
    expect(await screen.findByText('No fines have been assessed')).toBeTruthy();
    expect(await screen.findByText('No appeals have been filed')).toBeTruthy();
  });

  it('FR-006 the obligation list shows the exact amount, its currency and the remaining headroom', async () => {
    reads.fetchFineObligationsPage.mockResolvedValue(
      page([obligation(), obligation({ id: 'o2', fine_id: 'f2', amount: '1000', currency: 'UGX', remaining_headroom: '0' })]),
    );
    renderView();
    const list = await screen.findByRole('list', { name: 'Fine obligations' });
    expect(within(list).getByText('12.50 KES')).toBeTruthy();
    expect(within(list).getByText('1000 UGX')).toBeTruthy();
    expect(within(list).getByText('Remaining headroom on this source: 37.50 KES')).toBeTruthy();
    expect(within(list).getByText('Remaining headroom on this source: 0 UGX')).toBeTruthy();
    expect(screen.queryByText(/total/i)).toBeNull();
    expect(within(list).getByRole('button', { name: `Appeal fine ${FINE}` })).toBeTruthy();
  });

  it('FR-006 an appeal shows the inclusive appeal window end date', async () => {
    reads.fetchFineAppealsPage.mockResolvedValue(page([appealRead()]));
    renderView();
    const list = await screen.findByRole('list', { name: 'Appeals' });
    expect(within(list).getByText(/^Appeal window ends on /)).toHaveTextContent('15');
    expect(within(list).getByText('Disputed amount: 12.50 KES')).toBeTruthy();
    expect(within(list).getByRole('button', { name: `Decide appeal ${APPEAL}` })).toBeTruthy();
  });

  it('FR-006 a list load error shows the request id, and a 403 the denied state', async () => {
    reads.fetchFineObligationsPage.mockRejectedValue(httpError(500, 'INTERNAL_SERVER_ERROR', 'req-7'));
    reads.fetchFineAppealsPage.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    renderView();
    await waitFor(() =>
      expect(screen.getAllByRole('alert').some((a) => a.textContent?.includes('Request ID: req-7'))).toBe(true),
    );
    expect(screen.getAllByRole('alert').some((a) => a.textContent?.includes('Access denied'))).toBe(true);
  });

  it('FR-006 a partial list offers the next page', async () => {
    reads.fetchFineObligationsPage.mockResolvedValue(page([obligation()], { nextCursor: 'c2', total: 2 }));
    renderView();
    expect(await screen.findByText('Showing 1 of 2 fines.')).toBeTruthy();
  });

  it('FR-006 loading shows a skeleton while an assessment is in flight', async () => {
    api.assessLibraryFine.mockReturnValue(new Promise(() => undefined));
    renderView();
    assess();
    await waitFor(() =>
      expect(screen.getAllByRole('status').some((s) => s.textContent?.includes('Assessing the fine'))).toBe(true),
    );
  });

  it('FR-006 an obligation shows its own currency and policy version, and points to the headroom list', async () => {
    api.assessLibraryFine.mockResolvedValue(fine('5000', 'KES'));
    renderView();
    assess();
    const history = await screen.findByRole('list', { name: 'Fines and appeals' });
    expect(within(history).getByText(/^Amount: .*KES/)).toHaveTextContent('50.00');
    expect(within(history).getByText('Currency: KES')).toBeTruthy();
    expect(within(history).getByText(`Policy version reference: ${POLICY}`)).toBeTruthy();
    expect(within(history).getByText('Remaining headroom is shown in the list of fine obligations below.')).toBeTruthy();
    const [input, intentId] = api.assessLibraryFine.mock.calls[0];
    expect(input).toMatchObject({ source: 'loan', source_id: LOAN, amount: '50.00', currency: 'KES' });
    expect(intentId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('FR-006 fines in two currencies are listed separately and never totalled', async () => {
    api.assessLibraryFine.mockResolvedValueOnce(fine('5000', 'KES'));
    api.assessLibraryFine.mockResolvedValueOnce(fine('250', 'UGX', '88888888-8888-4888-8888-888888888888'));
    renderView();
    assess();
    await screen.findByText('Currency: KES');
    assess('2.50', 'UGX');
    await screen.findByText('Currency: UGX');
    expect(screen.getAllByText(/^Amount: /)).toHaveLength(2);
    expect(screen.queryByText(/total/i)).toBeNull();
  });

  it('FR-006 a currency mismatch is refused in plain words and nothing is charged', async () => {
    api.assessLibraryFine.mockRejectedValue(httpError(422, 'LIBRARY_FINE_CURRENCY_MISMATCH', 'req-8'));
    renderView();
    const section = assess();
    const alert = await within(section).findByRole('alert');
    expect(alert).toHaveTextContent('The currency must match the school fine policy. Nothing was charged.');
    expect(alert).toHaveTextContent('Request ID: req-8');
  });

  it('FR-006 a 403 renders the denied state', async () => {
    api.assessLibraryFine.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    renderView();
    const section = assess();
    expect(await within(section).findByRole('alert')).toHaveTextContent('Access denied');
  });

  it('FR-006 the release-gate denial renders the denied state', async () => {
    api.assessLibraryFine.mockRejectedValue(httpError(404, 'LIBRARY_NOT_RELEASED'));
    renderView();
    const section = assess();
    expect(await within(section).findByRole('alert')).toHaveTextContent('Access denied');
  });

  it('FR-006 an appeal moves the fine to the appealed state', async () => {
    api.assessLibraryFine.mockResolvedValue(fine('5000', 'KES'));
    api.fileLibraryFineAppeal.mockResolvedValue(appeal());
    renderView();
    assess();
    fireEvent.click(await screen.findByRole('button', { name: `Appeal fine ${FINE}` }));
    const section = screen.getByRole('heading', { name: 'Appeal a fine' }).parentElement as HTMLElement;
    expect(within(section).getByLabelText('Fine reference')).toHaveValue(FINE);
    fireEvent.change(within(section).getByLabelText('Reason for the appeal'), { target: { value: 'Returned on time' } });
    fireEvent.click(within(section).getByRole('button', { name: 'File appeal' }));
    expect(await screen.findByText('Appealed')).toBeTruthy();
    expect(screen.getByText('The fine is disputed until a reviewer decides.')).toBeTruthy();
  });

  it('FR-006 a reversal is shown as the corrected state', async () => {
    api.decideLibraryFineAppeal.mockResolvedValue(appeal({ status: 'reversed', decided_on: '2026-11-11', decision_reason: 'Wrong loan' }));
    renderView();
    const section = screen.getByRole('heading', { name: 'Decide an appeal' }).parentElement as HTMLElement;
    fireEvent.change(within(section).getByLabelText('Appeal reference'), { target: { value: APPEAL } });
    fireEvent.change(within(section).getByLabelText('Reason for the decision'), { target: { value: 'Wrong loan' } });
    fireEvent.click(within(section).getByRole('button', { name: 'Save decision' }));
    expect(await screen.findByText('Corrected: fine reversed')).toBeTruthy();
    expect(screen.getByText('The fine is no longer collectable.')).toBeTruthy();
  });

  it('FR-006 the assessor cannot decide their own appeal', async () => {
    api.decideLibraryFineAppeal.mockRejectedValue(httpError(403, 'LIBRARY_APPEAL_SAME_ASSESSOR'));
    renderView();
    const section = screen.getByRole('heading', { name: 'Decide an appeal' }).parentElement as HTMLElement;
    fireEvent.change(within(section).getByLabelText('Appeal reference'), { target: { value: APPEAL } });
    fireEvent.change(within(section).getByLabelText('Reason for the decision'), { target: { value: 'x' } });
    fireEvent.click(within(section).getByRole('button', { name: 'Save decision' }));
    expect(await within(section).findByRole('alert')).toHaveTextContent('Another reviewer is needed');
  });

  it('FR-006 offline shows the nothing-queued banner and disables every action', () => {
    online = false;
    renderView();
    expect(screen.getAllByRole('status').some((s) => /Nothing is saved or queued/.test(s.textContent ?? ''))).toBe(true);
    const section = assessSection();
    fireEvent.change(within(section).getByLabelText('Loan reference'), { target: { value: LOAN } });
    fireEvent.change(within(section).getByLabelText('Amount'), { target: { value: '5.00' } });
    fireEvent.change(within(section).getByLabelText('Currency code'), { target: { value: 'KES' } });
    expect(within(section).getByRole('button', { name: 'Assess fine' })).toBeDisabled();
  });

  it('FR-006 the view has no axe violations', async () => {
    const view = renderView();
    expect(await runAxe(view.container)).toHaveNoViolations();
  });
});

describe('FR-006 minor-unit money formatting', () => {
  it('FR-006 formats minor units exactly in the given currency', () => {
    expect(formatMinorUnits('12345', 'KES')).toMatch(/KES/);
    expect(formatMinorUnits('12345', 'KES')).toMatch(/123.45/);
    expect(formatMinorUnits('5', 'NGN')).toMatch(/0.05/);
  });

  it('FR-006 keeps every digit of an amount beyond float precision', () => {
    const text = formatMinorUnits('900719925474099312', 'ZAR') ?? '';
    expect(text.replace(/[^0-9]/g, '')).toBe('900719925474099312');
  });

  it('FR-006 refuses unreadable amounts and currencies instead of guessing', () => {
    expect(formatMinorUnits('12.5', 'KES')).toBeNull();
    expect(formatMinorUnits('100', 'kes')).toBeNull();
  });
});
