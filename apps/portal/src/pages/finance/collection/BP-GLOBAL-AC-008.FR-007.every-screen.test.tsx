/**
 * BP-GLOBAL-AC-008 FR-007, feature 19: the fee items, issue invoices, apply payment, provider
 * operations and reverse payment screens each render loading, empty, error (with the request
 * reference), denied and offline states with their own accessible message, and their controls
 * have accessible names and are reached by keyboard. The fee drafts screen is covered by
 * FeeDraftsPage.fr-007.test.tsx and the refund/dispute panels by ProviderPanels.fr-007.test.tsx;
 * axe runs are in collection-a11y.fr-007.test.tsx. Real components; only API modules are mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactElement } from 'react';

const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({
  getFeePolicy: vi.fn(),
  getObligationBatch: vi.fn(),
  listObligationItems: vi.fn(),
  getSettlement: vi.fn(),
  listSettlementAllocations: vi.fn(),
  listIndeterminateIntents: vi.fn(),
  listFeeItems: vi.fn(),
  listReversals: vi.fn(),
}));
vi.mock('./collection-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./collection-api')>()),
  getFeePolicy: api.getFeePolicy,
  getObligationBatch: api.getObligationBatch,
  listObligationItems: api.listObligationItems,
  getSettlement: api.getSettlement,
  listSettlementAllocations: api.listSettlementAllocations,
  listIndeterminateIntents: api.listIndeterminateIntents,
}));
vi.mock('./fee-item-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./fee-item-api')>()),
  listFeeItems: api.listFeeItems,
}));
vi.mock('./collection-reversal-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./collection-reversal-api')>()),
  listReversals: api.listReversals,
}));
vi.mock('./collection-adjustments-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./collection-adjustments-api')>()),
  listRefunds: vi.fn().mockResolvedValue({ data: [], meta: { hasMore: false, nextCursor: null } }),
  listDisputes: vi.fn().mockResolvedValue({ data: [], next_cursor: null, complete: true }),
}));

import FeeItemsPage from './FeeItemsPage';
import ObligationIssuePage from './ObligationIssuePage';
import ProviderOperationsPage from './ProviderOperationsPage';
import ReversalsPage from './ReversalsPage';
import SettlementAllocationPage from './SettlementAllocationPage';

const ID = '11111111-1111-4111-8111-111111111111';
const fail = (status: number, code?: string) => ({
  response: { status, data: code ? { error: { code } } : {}, headers: { 'x-request-id': 'req-19' } },
});

function mount(ui: ReactElement, entry = '/x', path = '/x') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <QueryClientProvider client={client}>
        <Routes><Route path={path} element={ui} /></Routes>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

type Screen = {
  name: string;
  ui: ReactElement;
  entry: string;
  path: string;
  loading: string;
  read: ReturnType<typeof vi.fn>[];
  emptyText: string | null;
};
const SCREENS: Screen[] = [
  { name: 'fee items', ui: <FeeItemsPage />, entry: '/x', path: '/x', loading: 'Loading fee items', read: [api.listFeeItems], emptyText: 'No fee items yet' },
  { name: 'issue invoices', ui: <ObligationIssuePage />, entry: `/x?version=${ID}`, path: '/x', loading: 'Loading fee version', read: [api.getFeePolicy], emptyText: null },
  { name: 'apply payment', ui: <SettlementAllocationPage />, entry: `/x/${ID}`, path: '/x/:settlementId', loading: 'Loading payment', read: [api.getSettlement, api.listSettlementAllocations], emptyText: null },
  { name: 'provider operations', ui: <ProviderOperationsPage />, entry: '/x', path: '/x', loading: 'Loading payments waiting for reconciliation', read: [api.listIndeterminateIntents], emptyText: 'Nothing waiting' },
  { name: 'reverse payment', ui: <ReversalsPage />, entry: '/x', path: '/x', loading: 'Loading reversals', read: [api.listReversals], emptyText: 'No reversals waiting' },
];
const PENDING = new Promise(() => undefined);

beforeEach(() => {
  online.value = true;
  Object.values(api).forEach((fn) => fn.mockReset());
  api.listFeeItems.mockResolvedValue({ data: [], next_cursor: null, complete: true });
  api.listIndeterminateIntents.mockResolvedValue({ items: [], next_cursor: null, complete: true });
  api.listReversals.mockResolvedValue({ data: [], next_cursor: null, complete: true });
});

describe.each(SCREENS)('BP-GLOBAL-AC-008 FR-007 feature 19 $name screen', (s) => {
  it(`BP-GLOBAL-AC-008 FR-007: ${s.name} names its loading state and keeps a level-one heading`, () => {
    s.read.forEach((fn) => fn.mockReturnValue(PENDING));
    mount(s.ui, s.entry, s.path);
    expect(screen.getByRole('status', { name: s.loading })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it(`BP-GLOBAL-AC-008 FR-007: ${s.name} shows its error with the request reference and a retry`, async () => {
    s.read.forEach((fn) => fn.mockRejectedValue(fail(500)));
    mount(s.ui, s.entry, s.path);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Request reference for support: req-19');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it(`BP-GLOBAL-AC-008 FR-007: ${s.name} shows denied in words with no retry`, async () => {
    s.read.forEach((fn) => fn.mockRejectedValue(fail(403)));
    mount(s.ui, s.entry, s.path);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Not permitted');
    expect(alert).toHaveTextContent('You do not have permission for this finance action.');
    expect(within(alert).queryByRole('button')).toBeNull();
  });

  it(`BP-GLOBAL-AC-008 FR-007: ${s.name} shows the disabled state in words with no retry`, async () => {
    s.read.forEach((fn) => fn.mockRejectedValue(fail(404, 'RELEASE.OPERATION.DISABLED')));
    mount(s.ui, s.entry, s.path);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('This finance action is not enabled for this school.');
    expect(within(alert).queryByRole('button')).toBeNull();
  });

  it(`BP-GLOBAL-AC-008 FR-007: ${s.name} shows the offline banner saying nothing is saved, queued or sent`, () => {
    online.value = false;
    s.read.forEach((fn) => fn.mockReturnValue(PENDING));
    mount(s.ui, s.entry, s.path);
    expect(screen.getByText('You are offline')).toBeInTheDocument();
    expect(screen.getByText(/Nothing is saved, queued or sent while you are offline/)).toBeInTheDocument();
  });

  if (s.emptyText) {
    it(`BP-GLOBAL-AC-008 FR-007: ${s.name} shows its own empty message`, async () => {
      mount(s.ui, s.entry, s.path);
      expect(await screen.findByText(s.emptyText as string)).toBeInTheDocument();
    });
  }
});

describe('BP-GLOBAL-AC-008 FR-007 feature 19 keyboard operation and names', () => {
  it('BP-GLOBAL-AC-008 FR-007: the new fee item action is a named button reached by keyboard and disabled offline', async () => {
    const user = userEvent.setup();
    mount(<FeeItemsPage />);
    const action = await screen.findByRole('button', { name: 'New fee item' });
    await user.tab();
    expect(action).toHaveFocus();
    online.value = false;
    const offline = mount(<FeeItemsPage />);
    expect(within(offline.container).getByRole('button', { name: 'New fee item' })).toBeDisabled();
  });

  it('BP-GLOBAL-AC-008 FR-007: every reversal request control and queue decision button has a name and is reached by tabbing', async () => {
    const user = userEvent.setup();
    api.listReversals.mockResolvedValue({
      data: [{ id: 'rev-1', kind: 'reversal', origin: 'manual', obligation_id: null, settlement_id: ID, amount: '250.00', currency: 'KES', status: 'requested', correction_of: null, version: 1, is_payment: false }],
      next_cursor: null,
      complete: true,
    });
    mount(<ReversalsPage />);
    const apply = await screen.findByRole('button', { name: 'Apply reversal rev-1' });
    const reject = screen.getByRole('button', { name: 'Reject reversal rev-1' });
    const controls = [
      ...screen.getAllByRole('textbox'),
      screen.getByRole('combobox', { name: /Payment to reverse/ }),
      screen.getByRole('button', { name: 'Request reversal' }),
      apply,
      reject,
    ];
    for (const control of controls) expect(control).toHaveAccessibleName();
    expect(screen.queryByRole('textbox', { name: /Settlement/ })).toBeNull();
    expect(screen.getByRole('table', { name: 'Requested reversals' })).toBeInTheDocument();
    const seen = new Set<Element>();
    for (let i = 0; i < 14; i += 1) {
      await user.tab();
      if (document.activeElement) seen.add(document.activeElement);
    }
    expect(controls.filter((c) => !seen.has(c)).map((c) => c.outerHTML.slice(0, 100))).toEqual([]);
  });
});
