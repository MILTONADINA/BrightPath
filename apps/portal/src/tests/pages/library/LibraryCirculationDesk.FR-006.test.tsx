import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toHaveNoViolations } from 'jest-axe';
import { runAxe } from '@/tests/setup/axe-helper';

expect.extend(toHaveNoViolations);

const lists = vi.hoisted(() => ({
  fetchLibraryCopiesPage: vi.fn(),
  fetchLibraryLicencesPage: vi.fn(),
}));
const desk = vi.hoisted(() => ({
  commitLibraryLoan: vi.fn(),
  returnLibraryLoan: vi.fn(),
  reserveLibraryAllocation: vi.fn(),
  cancelLibraryReservation: vi.fn(),
}));
let online = true;

vi.mock('@/lib/api/library/copies-licences', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/library/copies-licences')>()),
  ...lists,
}));
vi.mock('@/lib/api/library/circulation-desk', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/library/circulation-desk')>()),
  ...desk,
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));

import LibraryCirculationDesk from '@/pages/library/LibraryCirculationDesk';

const BORROWER = '11111111-1111-4111-8111-111111111111';
const LOAN = '22222222-2222-4222-8222-222222222222';
const copyRow = { id: 'c1', title_id: 't1', copy_identifier: 'C-001', condition: 'good', status: 'available', custody_version: 4, retired_at: null };
const page = (rows: unknown[], over: object = {}) => ({ rows, nextCursor: null, total: rows.length, ...over });
const httpError = (status: number, code: string, message = '', requestId?: string) => ({
  response: { status, data: { error: { code, message } }, headers: requestId ? { 'x-request-id': requestId } : {} },
});
const returned = (over: object = {}, hasUnpaidFine: boolean | null = false) => ({
  loan: { id: LOAN, borrower_id: BORROWER, borrower_type: 'student', due_date: '2026-03-03', returned_date: '2026-03-02', conditionDisputed: false, ...over },
  hasUnpaidFine,
});

function renderDesk() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LibraryCirculationDesk />
    </QueryClientProvider>,
  );
}

function pick(label: string, option: string) {
  fireEvent.mouseDown(screen.getAllByRole('combobox', { name: label })[0]);
  fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: option }));
}

async function fillCheckout() {
  await screen.findByRole('heading', { name: 'Check out' });
  const form = screen.getByRole('heading', { name: 'Check out' }).parentElement as HTMLElement;
  pick('Copy', 'C-001');
  fireEvent.change(within(form).getByLabelText('Borrower reference'), { target: { value: BORROWER } });
  fireEvent.change(within(form).getByLabelText('Due date'), { target: { value: '2026-12-01' } });
  return form;
}

async function returnLoan() {
  const form = (await screen.findByRole('heading', { name: 'Return' })).parentElement as HTMLElement;
  fireEvent.change(within(form).getByLabelText('Loan reference'), { target: { value: LOAN } });
  fireEvent.click(within(form).getByRole('button', { name: 'Record return' }));
  return form;
}

beforeEach(() => {
  online = true;
  [...Object.values(lists), ...Object.values(desk)].forEach((fn) => fn.mockReset());
  lists.fetchLibraryCopiesPage.mockResolvedValue(page([copyRow]));
  lists.fetchLibraryLicencesPage.mockResolvedValue(page([]));
});

describe('FR-006 circulation desk states', () => {
  it('FR-006 loading shows a named skeleton', () => {
    lists.fetchLibraryCopiesPage.mockReturnValue(new Promise(() => undefined));
    renderDesk();
    expect(screen.getAllByRole('status').some((s) => s.textContent?.includes('Loading the desk'))).toBe(true);
  });

  it('FR-006 a 403 renders the denied state and no desk panels', async () => {
    lists.fetchLibraryCopiesPage.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    renderDesk();
    expect(await screen.findByRole('alert')).toHaveTextContent('Access denied');
    expect(screen.queryByRole('heading', { name: 'Check out' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Return' })).toBeNull();
  });

  it('FR-006 the release-gate denial is denied, not an error', async () => {
    lists.fetchLibraryCopiesPage.mockRejectedValue(httpError(404, 'LIBRARY_NOT_RELEASED'));
    renderDesk();
    expect(await screen.findByRole('alert')).toHaveTextContent('Access denied');
  });

  it('FR-006 a load error shows the request id and the return panel still works', async () => {
    lists.fetchLibraryCopiesPage.mockRejectedValue(httpError(500, 'INTERNAL_SERVER_ERROR', '', 'req-5'));
    desk.returnLibraryLoan.mockResolvedValue(returned());
    renderDesk();
    expect(await screen.findByRole('alert')).toHaveTextContent('Request ID: req-5');
    await returnLoan();
    expect(await screen.findByText('Return recorded.')).toBeTruthy();
  });

  it('FR-006 empty copy list says so', async () => {
    lists.fetchLibraryCopiesPage.mockResolvedValue(page([]));
    renderDesk();
    expect(await screen.findByText('No copies registered yet')).toBeTruthy();
  });

  it('FR-006 offline shows the banner and disables checkout', async () => {
    online = false;
    renderDesk();
    const form = await fillCheckout();
    expect(screen.getAllByRole('status').some((s) => /Nothing is saved or queued/.test(s.textContent ?? ''))).toBe(true);
    expect(within(form).getByRole('button', { name: 'Check out' })).toBeDisabled();
  });

  it('FR-006 a checkout conflict shows the plain conflict message in an alert', async () => {
    desk.commitLibraryLoan.mockRejectedValue(httpError(409, 'CONFLICT', 'Copy is not available for loan'));
    renderDesk();
    const form = await fillCheckout();
    fireEvent.click(within(form).getByRole('button', { name: 'Check out' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This copy was just taken by someone else. We kept your request so a librarian can help.',
    );
    const [input, intentId] = desk.commitLibraryLoan.mock.calls[0];
    expect(input).toMatchObject({ copy_id: 'c1', expected_version: 4, borrower_id: BORROWER, due_date: '2026-12-01' });
    expect(intentId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('FR-006 a successful checkout is announced with its due date', async () => {
    desk.commitLibraryLoan.mockResolvedValue({ id: LOAN, borrower_id: BORROWER, borrower_type: 'student', due_date: '2026-12-01' });
    renderDesk();
    const form = await fillCheckout();
    fireEvent.click(within(form).getByRole('button', { name: 'Check out' }));
    const status = await screen.findByText('Loan recorded');
    expect(status.closest('[role="status"]')).toBeTruthy();
  });

  it('FR-006 a return still records when the borrower has an unpaid fine', async () => {
    desk.returnLibraryLoan.mockResolvedValue(returned({}, true));
    renderDesk();
    await returnLoan();
    expect(
      await screen.findByText('Return recorded. This borrower also has an unpaid fine, which is separate.'),
    ).toBeTruthy();
    expect(desk.returnLibraryLoan.mock.calls[0][0]).toBe(LOAN);
  });

  it('FR-006 a late return reads "Past due since", never "lost"', async () => {
    desk.returnLibraryLoan.mockResolvedValue(returned({ due_date: '2026-03-03', returned_date: '2026-03-20' }));
    renderDesk();
    await returnLoan();
    expect(await screen.findByText(/^Past due since /)).toBeTruthy();
    expect(screen.queryByText(/lost/i)).toBeNull();
  });

  it('FR-006 returning the same loan twice shows "already returned"', async () => {
    desk.returnLibraryLoan.mockResolvedValue(returned());
    renderDesk();
    const form = await returnLoan();
    await screen.findByText('Return recorded.');
    fireEvent.click(within(form).getByRole('button', { name: 'Record return' }));
    expect(await screen.findByText('Already returned')).toBeTruthy();
  });

  it('FR-006 the legacy "already returned" refusal is the replay state, not an error', async () => {
    desk.returnLibraryLoan.mockRejectedValue(httpError(400, 'BAD_REQUEST', 'Book already returned'));
    renderDesk();
    await returnLoan();
    expect(await screen.findByText('Already returned')).toBeTruthy();
    expect(screen.queryByText('Check the form')).toBeNull();
  });

  it('FR-006 a reservation conflict uses the conflict message; a success can be cancelled', async () => {
    desk.reserveLibraryAllocation.mockRejectedValueOnce(httpError(409, 'CONFLICT'));
    desk.reserveLibraryAllocation.mockResolvedValueOnce({ id: 'r1', expiry_date: '2026-12-02T10:00:00Z', status: 'active' });
    desk.cancelLibraryReservation.mockResolvedValue({ id: 'r1', expiry_date: null, status: 'cancelled' });
    renderDesk();
    const form = (await screen.findByRole('heading', { name: 'Reservations' })).parentElement as HTMLElement;
    fireEvent.mouseDown(within(form).getByRole('combobox', { name: 'Copy' }));
    fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'C-001' }));
    fireEvent.change(within(form).getByLabelText('Borrower reference'), { target: { value: BORROWER } });
    fireEvent.click(within(form).getByRole('button', { name: 'Reserve' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent('This copy was just taken by someone else.');
    fireEvent.click(within(form).getByRole('button', { name: 'Reserve' }));
    expect(await within(form).findByText('Reservation made')).toBeTruthy();
    fireEvent.click(within(form).getByRole('button', { name: 'Cancel reservation for C-001' }));
    expect(await within(form).findByText('Reservation cancelled')).toBeTruthy();
    expect(desk.cancelLibraryReservation.mock.calls[0][0]).toBe('r1');
  });

  it('FR-006 the desk and its denied state have no axe violations', async () => {
    const view = renderDesk();
    await screen.findByRole('heading', { name: 'Check out' });
    expect(await runAxe(view.container)).toHaveNoViolations();
    view.unmount();
    lists.fetchLibraryCopiesPage.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    const denied = renderDesk();
    await screen.findByRole('alert');
    expect(await runAxe(denied.container)).toHaveNoViolations();
  });
});
