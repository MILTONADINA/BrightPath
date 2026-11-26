/**
 * BP-GLOBAL-AC-008 / FR-006 (features/feature-23-library.md, Screen
 * Requirements and UX Content): every library staff view announces its
 * loading, empty, error, offline and success states through a live region
 * (role=status or role=alert), names every control, has no axe violations,
 * and lets a keyboard-only user reach and run the view's primary action.
 *
 * Only the API boundary is mocked; each page renders with its real hooks,
 * panels and state components.
 */
import type { ComponentType } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toHaveNoViolations } from 'jest-axe';
import { runAxe } from '@/tests/setup/axe-helper';

expect.extend(toHaveNoViolations);

const api = vi.hoisted(() => ({
  fetchCataloguePage: vi.fn(),
  fetchLibraryCopiesPage: vi.fn(), fetchLibraryLicencesPage: vi.fn(), registerLibraryCopy: vi.fn(),
  fetchAllocationsPage: vi.fn(), fetchCopyCustodyPage: vi.fn(), fetchLossRecordsPage: vi.fn(),
  fetchFineObligationsPage: vi.fn(), fetchFineAppealsPage: vi.fn(),
  returnLibraryLoan: vi.fn(), recordLibraryLoss: vi.fn(), assessLibraryFine: vi.fn(),
}));
let online = true;

vi.mock('@/lib/api/library/catalogue', async (original) => ({
  ...(await original<typeof import('@/lib/api/library/catalogue')>()),
  fetchCataloguePage: api.fetchCataloguePage,
}));
vi.mock('@/lib/api/library/copies-licences', async (original) => ({
  ...(await original<typeof import('@/lib/api/library/copies-licences')>()),
  fetchLibraryCopiesPage: api.fetchLibraryCopiesPage,
  fetchLibraryLicencesPage: api.fetchLibraryLicencesPage,
  registerLibraryCopy: api.registerLibraryCopy,
}));
vi.mock('@/lib/api/library/reads', async (original) => ({
  ...(await original<typeof import('@/lib/api/library/reads')>()),
  fetchAllocationsPage: api.fetchAllocationsPage,
  fetchCopyCustodyPage: api.fetchCopyCustodyPage,
  fetchLossRecordsPage: api.fetchLossRecordsPage,
  fetchFineObligationsPage: api.fetchFineObligationsPage,
  fetchFineAppealsPage: api.fetchFineAppealsPage,
}));
vi.mock('@/lib/api/library/circulation-desk', async (original) => ({
  ...(await original<typeof import('@/lib/api/library/circulation-desk')>()),
  returnLibraryLoan: api.returnLibraryLoan,
}));
vi.mock('@/lib/api/library/losses', async (original) => ({
  ...(await original<typeof import('@/lib/api/library/losses')>()),
  recordLibraryLoss: api.recordLibraryLoss,
}));
vi.mock('@/lib/api/library/fines-appeals', async (original) => ({
  ...(await original<typeof import('@/lib/api/library/fines-appeals')>()),
  assessLibraryFine: api.assessLibraryFine,
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));

import LibraryCatalogue from '@/pages/library/LibraryCatalogue';
import LibraryCopiesLicences from '@/pages/library/LibraryCopiesLicences';
import LibraryCirculationDesk from '@/pages/library/LibraryCirculationDesk';
import LibraryLossDamage from '@/pages/library/LibraryLossDamage';
import LibraryFinesAppeals from '@/pages/library/LibraryFinesAppeals';

type User = ReturnType<typeof userEvent.setup>;
const LOAN = '22222222-2222-4222-8222-222222222222';
const LOSS = '33333333-3333-4333-8333-333333333333';
const FINE = '55555555-5555-4555-8555-555555555555';
const title = { id: 't1', title: 'Atlas of Rivers', author: 'A. Mensah', isbn: null, category: 'reference', language: 'en', copies_total: 2, copies_available: 1 };
const copy = { id: 'c1', title_id: 't1', copy_identifier: 'C-001', condition: 'good', status: 'available', custody_version: 4, retired_at: null };
const page = (rows: unknown[], nextCursor: string | null = null) => ({ rows, nextCursor, total: rows.length });
const never = () => new Promise<never>(() => undefined);
const serverError = { response: { status: 500, data: { error: { code: 'INTERNAL' } }, headers: { 'x-request-id': 'req-ac008' } } };
const LIST_FETCHERS = [
  api.fetchLibraryCopiesPage, api.fetchLibraryLicencesPage, api.fetchAllocationsPage,
  api.fetchLossRecordsPage, api.fetchFineObligationsPage, api.fetchFineAppealsPage,
];

interface Screen {
  name: string;
  View: ComponentType;
  heading: string;
  loading: RegExp;
  empty: RegExp;
  errorTitle: RegExp;
  primary: string;
  /** Keyboard-only run of the primary action from a focused primary control. */
  run: (user: User) => Promise<void>;
  success: RegExp;
}

async function tabTo(user: User, target: HTMLElement) {
  for (let i = 0; i < 60 && document.activeElement !== target; i += 1) await user.tab();
  expect(target).toHaveFocus();
}

async function chooseByKeyboard(user: User, select: HTMLElement, option: string) {
  await tabTo(user, select);
  await user.keyboard('{ArrowDown}');
  expect(screen.getByRole('option', { name: option })).toBeVisible();
  for (let i = 0; i < 10 && document.activeElement !== screen.getByRole('option', { name: option }); i += 1) {
    await user.keyboard('{ArrowDown}');
  }
  await user.keyboard('{Enter}');
  expect(select).toHaveFocus();
}

const SCREENS: Screen[] = [
  {
    name: 'Catalogue', View: LibraryCatalogue, heading: 'Library catalogue',
    loading: /Loading titles/, empty: /No titles yet/, errorTitle: /The catalogue could not be loaded/,
    primary: 'Load more titles', success: /Titles shown: 2 of 2/,
    run: async (user) => {
      await tabTo(user, screen.getByRole('button', { name: 'Load more titles' }));
      await user.keyboard('{Enter}');
      await waitFor(() => expect(api.fetchCataloguePage).toHaveBeenLastCalledWith('n2'));
    },
  },
  {
    name: 'Copies and licences', View: LibraryCopiesLicences, heading: 'Copies and licences',
    loading: /Loading copies/, empty: /No copies registered yet/, errorTitle: /The copies could not be loaded/,
    primary: 'Register a copy', success: /Copy C-002 registered/,
    run: async (user) => {
      await tabTo(user, screen.getByRole('button', { name: 'Register a copy' }));
      await user.keyboard('{Enter}');
      const dialog = await screen.findByRole('dialog', { name: 'Register a copy' });
      await chooseByKeyboard(user, within(dialog).getByRole('combobox', { name: 'Title' }), 'Atlas of Rivers');
      await tabTo(user, within(dialog).getByRole('textbox', { name: 'Copy identifier' }));
      await user.keyboard('C-002');
      await tabTo(user, within(dialog).getByRole('button', { name: 'Register copy' }));
      await user.keyboard('{Enter}');
      await waitFor(() => expect(api.registerLibraryCopy).toHaveBeenCalledTimes(1));
    },
  },
  {
    name: 'Circulation desk', View: LibraryCirculationDesk, heading: 'Circulation desk',
    loading: /Loading the desk/, empty: /No copies registered yet/, errorTitle: /The desk could not load copies/,
    primary: 'Record return', success: /Return recorded/,
    run: async (user) => {
      await tabTo(user, screen.getByRole('textbox', { name: 'Loan reference' }));
      await user.keyboard(LOAN);
      await tabTo(user, screen.getByRole('button', { name: 'Record return' }));
      await user.keyboard('{Enter}');
      await waitFor(() => expect(api.returnLibraryLoan).toHaveBeenCalledTimes(1));
    },
  },
  {
    name: 'Loss and damage', View: LibraryLossDamage, heading: 'Loss and damage',
    loading: /Loading copies/, empty: /No loss or damage has been recorded/, errorTitle: /The copies could not be loaded/,
    primary: 'Record', success: /Recorded/,
    run: async (user) => {
      await chooseByKeyboard(user, screen.getByRole('combobox', { name: 'Copy' }), 'C-001');
      await tabTo(user, screen.getByRole('button', { name: 'Record' }));
      await user.keyboard('{Enter}');
      await waitFor(() => expect(api.recordLibraryLoss).toHaveBeenCalledTimes(1));
    },
  },
  {
    name: 'Fines and appeals', View: LibraryFinesAppeals, heading: 'Fines and appeals',
    loading: /Loading fine obligations/, empty: /No fines have been assessed/, errorTitle: /The fine obligations could not be loaded/,
    primary: 'Assess fine', success: /The fine was assessed/,
    run: async (user) => {
      await tabTo(user, screen.getByRole('textbox', { name: 'Loan reference' }));
      await user.keyboard(LOAN);
      await tabTo(user, screen.getByRole('textbox', { name: 'Amount' }));
      await user.keyboard('50.00');
      await tabTo(user, screen.getByRole('textbox', { name: 'Currency code' }));
      await user.keyboard('KES');
      await tabTo(user, screen.getByRole('button', { name: 'Assess fine' }));
      await user.keyboard('{Enter}');
      await waitFor(() => expect(api.assessLibraryFine).toHaveBeenCalledTimes(1));
    },
  },
];

function renderScreen(View: ComponentType) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><View /></QueryClientProvider>);
}

const announced = (pattern: RegExp, role: 'status' | 'alert') =>
  screen.queryAllByRole(role).some((node) => pattern.test(node.textContent ?? ''));

/** Every interactive control exposes a non-empty accessible name. */
function expectEveryControlNamed() {
  for (const role of ['button', 'textbox', 'combobox', 'checkbox', 'spinbutton', 'link'] as const) {
    const all = screen.queryAllByRole(role);
    expect(screen.queryAllByRole(role, { name: /\S/ }), `every ${role} is named`).toHaveLength(all.length);
  }
}

beforeEach(() => {
  online = true;
  Object.values(api).forEach((fn) => fn.mockReset());
  api.fetchCataloguePage.mockImplementation(async (cursor: string | null) =>
    cursor === 'n2'
      ? { titles: [{ ...title, id: 't2', title: 'Kiswahili Grammar' }], nextCursor: null, total: 2 }
      : { titles: [title], nextCursor: 'n2', total: 2 });
  api.fetchLibraryCopiesPage.mockResolvedValue(page([copy]));
  for (const fetcher of LIST_FETCHERS.slice(1)) fetcher.mockResolvedValue(page([]));
  api.registerLibraryCopy.mockResolvedValue({ ...copy, id: 'c2', copy_identifier: 'C-002' });
  api.returnLibraryLoan.mockResolvedValue({ loan: { id: LOAN, borrower_id: 'b', borrower_type: 'student', due_date: '2026-12-01', returned_date: '2026-11-20', conditionDisputed: false }, hasUnpaidFine: false });
  api.recordLibraryLoss.mockResolvedValue({ id: LOSS, loss_id: LOSS, version: 1, event: 'recorded', kind: 'damaged', decision: null, copy_id: 'c1', note: null, reason: null, supersedes_version: null, created_at: '2026-11-20T09:00:00Z' });
  api.assessLibraryFine.mockResolvedValue({ id: FINE, status: 'pending', obligation: { amount_minor: '5000', currency: 'KES', policy_version_id: 'p1' } });
});

describe.each(SCREENS)('BP-GLOBAL-AC-008 FR-006 $name screen states and keyboard operation', (s) => {
  it(`BP-GLOBAL-AC-008 FR-006 ${s.name}: loading is announced in a polite status region`, async () => {
    api.fetchCataloguePage.mockImplementation(never);
    for (const fetcher of LIST_FETCHERS) fetcher.mockImplementation(never);
    renderScreen(s.View);
    await waitFor(() => expect(announced(s.loading, 'status')).toBe(true));
  });

  it(`BP-GLOBAL-AC-008 FR-006 ${s.name}: empty is announced as status text`, async () => {
    api.fetchCataloguePage.mockResolvedValue({ titles: [], nextCursor: null, total: 0 });
    for (const fetcher of LIST_FETCHERS) fetcher.mockResolvedValue(page([]));
    renderScreen(s.View);
    await waitFor(() => expect(announced(s.empty, 'status')).toBe(true));
  });

  it(`BP-GLOBAL-AC-008 FR-006 ${s.name}: a load error is an alert with the request id and a named retry`, async () => {
    api.fetchCataloguePage.mockRejectedValue(serverError);
    for (const fetcher of LIST_FETCHERS) fetcher.mockRejectedValue(serverError);
    const view = renderScreen(s.View);
    await waitFor(() => expect(announced(s.errorTitle, 'alert')).toBe(true));
    expect(announced(/Request ID: req-ac008/, 'alert')).toBe(true);
    expect(screen.getAllByRole('button', { name: 'Try again' }).length).toBeGreaterThan(0);
    expectEveryControlNamed();
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it(`BP-GLOBAL-AC-008 FR-006 ${s.name}: offline is announced, nothing is queued and the primary action is disabled`, async () => {
    online = false;
    const view = renderScreen(s.View);
    await screen.findByRole('button', { name: s.primary });
    expect(announced(/Nothing is saved or queued/, 'status')).toBe(true);
    expect(screen.getByRole('button', { name: s.primary })).toBeDisabled();
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it(`BP-GLOBAL-AC-008 FR-006 ${s.name}: every control is named, keyboard alone reaches and runs the primary action, and success is announced`, async () => {
    const user = userEvent.setup();
    const view = renderScreen(s.View);
    expect(screen.getByRole('heading', { level: 1, name: s.heading })).toBeInTheDocument();
    await screen.findByRole('button', { name: s.primary });
    await waitFor(() => expect(screen.queryAllByRole('status', { busy: true })).toHaveLength(0));
    expectEveryControlNamed();
    expect(await runAxe(view.container)).toHaveNoViolations();
    await s.run(user);
    await waitFor(() => expect(announced(s.success, 'status')).toBe(true));
    expectEveryControlNamed();
    expect(await runAxe(view.container)).toHaveNoViolations();
  });
});
