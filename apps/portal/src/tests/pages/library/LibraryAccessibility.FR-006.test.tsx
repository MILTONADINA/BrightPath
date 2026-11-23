import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toHaveNoViolations } from 'jest-axe';
import { runAxe } from '@/tests/setup/axe-helper';
import LibraryCirculationDesk from '@/pages/library/LibraryCirculationDesk';

expect.extend(toHaveNoViolations);
const api = vi.hoisted(() => ({
  fetchLibraryCopiesPage: vi.fn(), fetchLibraryLicencesPage: vi.fn(),
  commitLibraryLoan: vi.fn(), returnLibraryLoan: vi.fn(),
  reserveLibraryAllocation: vi.fn(), cancelLibraryReservation: vi.fn(),
  fetchAllocationsPage: vi.fn(),
}));
vi.mock('@/lib/api/library/copies-licences', async (original) => ({
  ...(await original<typeof import('@/lib/api/library/copies-licences')>()),
  fetchLibraryCopiesPage: api.fetchLibraryCopiesPage,
  fetchLibraryLicencesPage: api.fetchLibraryLicencesPage,
}));
vi.mock('@/lib/api/library/circulation-desk', async (original) => ({
  ...(await original<typeof import('@/lib/api/library/circulation-desk')>()),
  commitLibraryLoan: api.commitLibraryLoan, returnLibraryLoan: api.returnLibraryLoan,
  reserveLibraryAllocation: api.reserveLibraryAllocation,
  cancelLibraryReservation: api.cancelLibraryReservation,
}));
vi.mock('@/lib/api/library/reads', async (original) => ({
  ...(await original<typeof import('@/lib/api/library/reads')>()),
  fetchAllocationsPage: api.fetchAllocationsPage,
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
const BORROWER = '11111111-1111-4111-8111-111111111111';
const LOAN = '22222222-2222-4222-8222-222222222222';
const copy = { id: 'c1', title_id: 't1', copy_identifier: 'C-001', condition: 'good', status: 'available', custody_version: 4, retired_at: null };
const page = (rows: unknown[]) => ({ rows, nextCursor: null, total: rows.length });

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  api.fetchLibraryCopiesPage.mockResolvedValue(page([copy]));
  api.fetchLibraryLicencesPage.mockResolvedValue(page([]));
  api.fetchAllocationsPage.mockResolvedValue(page([]));
});

async function desk() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><LibraryCirculationDesk /></QueryClientProvider>);
  await screen.findByRole('region', { name: 'Check out' });
  return view;
}

// Reach controls through the actual tab order, never click/focus them directly.
async function tabTo(user: ReturnType<typeof userEvent.setup>, target: HTMLElement) {
  for (let i = 0; i < 40 && document.activeElement !== target; i += 1) await user.tab();
  expect(target).toHaveFocus();
}

async function chooseCopy(user: ReturnType<typeof userEvent.setup>, region: HTMLElement) {
  const select = within(region).getByRole('combobox', { name: 'Copy' });
  await tabTo(user, select);
  await user.keyboard('{ArrowDown}');
  expect(screen.getByRole('listbox')).toBeVisible();
  expect(screen.getByRole('option', { name: 'C-001' })).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(select).toHaveFocus();
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(select).toHaveTextContent('C-001');
}

describe('BP-GLOBAL-AC-008 FR-006 library keyboard and screen-reader proof', () => {
  it('checks out using named fields, keyboard-only selection and submission, then announces success without axe violations', async () => {
    api.commitLibraryLoan.mockResolvedValue({ id: LOAN, borrower_id: BORROWER, borrower_type: 'student', due_date: '2026-12-01' });
    const user = userEvent.setup();
    const view = await desk();
    const region = screen.getByRole('region', { name: 'Check out' });
    expect(await runAxe(view.container)).toHaveNoViolations();
    await chooseCopy(user, region);
    const borrower = within(region).getByRole('textbox', { name: 'Borrower reference' });
    await user.tab();
    expect(borrower).toHaveFocus();
    await user.keyboard(BORROWER);
    await user.tab();
    expect(within(region).getByRole('combobox', { name: 'Borrower type' })).toHaveFocus();
    await user.tab();
    const due = within(region).getByLabelText('Due date');
    expect(due).toHaveFocus();
    // jsdom's date input has no native date picker; user-event types the ISO value.
    await user.type(due, '2026-12-01', { skipClick: true });
    await user.tab();
    expect(within(region).getByRole('button', { name: 'Check out' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(api.commitLibraryLoan).toHaveBeenCalledTimes(1));
    expect(api.commitLibraryLoan.mock.calls[0][0]).toMatchObject({ copy_id: 'c1', expected_version: 4, borrower_id: BORROWER, due_date: '2026-12-01' });
    expect((await within(region).findByText('Loan recorded')).closest('[role="status"]')).toHaveAttribute('aria-live', 'polite');
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it('records a return with a keyboard-operated labelled checkbox and live success text', async () => {
    api.returnLibraryLoan.mockResolvedValue({ loan: { id: LOAN, due_date: '2026-12-01', returned_date: '2026-11-20' }, hasUnpaidFine: true });
    const user = userEvent.setup();
    const view = await desk();
    const region = screen.getByRole('region', { name: 'Return' });
    await tabTo(user, within(region).getByRole('textbox', { name: 'Loan reference' }));
    await user.keyboard(LOAN);
    await user.tab();
    const condition = within(region).getByRole('checkbox', { name: 'The condition of the copy is disputed' });
    expect(condition).toHaveFocus();
    await user.keyboard(' ');
    expect(condition).toBeChecked();
    await user.tab();
    expect(within(region).getByRole('button', { name: 'Record return' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(api.returnLibraryLoan).toHaveBeenCalledTimes(1));
    expect(api.returnLibraryLoan.mock.calls[0].slice(0, 2)).toEqual([LOAN, true]);
    expect((await within(region).findByText(/Return recorded\. This borrower/)).closest('[role="status"]')).toHaveAttribute('aria-live', 'polite');
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it('reserves and cancels by keyboard, restores select focus on Escape and announces conflicts as text', async () => {
    api.reserveLibraryAllocation.mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'CONFLICT' } } } });
    api.reserveLibraryAllocation.mockResolvedValueOnce({ id: 'r1', expiry_date: null, status: 'active' });
    api.cancelLibraryReservation.mockResolvedValue({ id: 'r1', expiry_date: null, status: 'cancelled' });
    const user = userEvent.setup();
    const view = await desk();
    const region = screen.getByRole('region', { name: 'Reservations' });
    const kind = within(region).getByRole('combobox', { name: 'Reserve' });
    await tabTo(user, kind);
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('listbox')).toBeVisible();
    await user.keyboard('{Escape}');
    expect(kind).toHaveFocus();
    expect(screen.queryByRole('listbox')).toBeNull();
    await chooseCopy(user, region);
    await user.tab();
    expect(within(region).getByRole('textbox', { name: 'Borrower reference' })).toHaveFocus();
    await user.keyboard(BORROWER);
    await user.tab();
    expect(within(region).getByRole('combobox', { name: 'Borrower type' })).toHaveFocus();
    await user.tab();
    expect(within(region).getByRole('button', { name: 'Reserve', exact: true })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await within(region).findByRole('alert')).toHaveTextContent('This copy was just taken by someone else.');
    expect(await runAxe(view.container)).toHaveNoViolations();
    await tabTo(user, within(region).getByRole('button', { name: 'Reserve', exact: true }));
    await user.keyboard('{Enter}');
    await within(region).findByText('Reservation made');
    await tabTo(user, within(region).getByRole('button', { name: 'Cancel reservation for C-001' }));
    await user.keyboard('{Enter}');
    expect((await within(region).findByText('Reservation cancelled')).closest('[role="status"]')).toHaveAttribute('aria-live', 'polite');
    expect(api.cancelLibraryReservation.mock.calls[0][0]).toBe('r1');
    expect(await runAxe(view.container)).toHaveNoViolations();
  });
});
