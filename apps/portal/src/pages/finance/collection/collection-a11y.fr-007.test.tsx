/**
 * FR-007 (BP-GLOBAL-AC-008): the finance collection screens have no axe
 * violations (WCAG 2.2 AA rule set) in their empty, loaded and offline states.
 * Rendered with real MUI components; only the API modules are mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { expect as vitestExpect } from 'vitest';
import { configureAxe, toHaveNoViolations } from 'jest-axe';
import type { ReactNode } from 'react';

vitestExpect.extend(toHaveNoViolations);

const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({
  listFeeDrafts: vi.fn(),
  listDraftVersions: vi.fn(),
  publishFeeDraft: vi.fn(),
  createFeeDraft: vi.fn(),
  updateFeeDraft: vi.fn(),
  listIndeterminateIntents: vi.fn(),
  reconcileIntent: vi.fn(),
}));
vi.mock('./collection-api', () => api);
vi.mock('./collection-adjustments-api', () => ({
  listRefunds: vi.fn().mockResolvedValue({
    data: [{ id: 'r1', payment_id: 'p1', amount: '250.00', currency: 'UGX', status: 'requested', created_at: '2026-11-10T08:00:00Z' }],
    meta: { hasMore: false, nextCursor: null },
  }),
  listDisputes: vi.fn().mockResolvedValue({
    data: [{ id: 'd1', payment_id: '90909090-9090-4090-8090-909090909090', amount: '300.00', currency: 'TZS', status: 'open', version: 1, response_deadline: null }],
    next_cursor: null,
    complete: true,
  }),
  openDispute: vi.fn(),
  resolveDispute: vi.fn(),
}));

import FeeDraftsPage from './FeeDraftsPage';
import ObligationIssuePage from './ObligationIssuePage';
import SettlementAllocationPage from './SettlementAllocationPage';
import ProviderOperationsPage from './ProviderOperationsPage';

const draft = {
  id: 'd1',
  name: 'Tuition',
  version: 3,
  scope: { school_name: 'Leaf School', period: 'Term 1', cohort: 'Grade 4', currency: 'KES', due_rule: 'Calendar day 10' },
  amount: { amount: '15000.00', currency: 'KES' },
  ambiguities: [] as string[],
  updated_at: '2026-11-01T00:00:00Z',
};
const intent = {
  id: 'intent-0000-1111-2222-abcdef12',
  effect_id: 'eff-1',
  state: 'indeterminate' as const,
  reserved: { amount: '500.00', currency: 'UGX' },
  ledger_settlement_id: null,
  created_at: '2026-11-10T08:00:00Z',
  last_checked_at: null,
};

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

// jsdom cannot compute colour contrast, so that one rule is off; every other
// WCAG 2.x A/AA rule axe ships runs.
const axe = configureAxe({
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
  rules: { 'color-contrast': { enabled: false } },
});
// jest-axe ships no declarations (src/types/jest-axe.d.ts), so `axe` is
// untyped; give the one field the positive control reads its real axe shape.
type AxeViolation = { id: string; nodes: unknown[] };
const violations = (container: HTMLElement): Promise<{ violations: AxeViolation[] }> => axe(container);

beforeEach(() => {
  online.value = true;
  Object.values(api).forEach((fn) => fn.mockReset());
  api.listFeeDrafts.mockResolvedValue({ items: [draft], next_cursor: null, complete: true });
  api.listDraftVersions.mockResolvedValue({ items: [], next_cursor: null, complete: true });
  api.listIndeterminateIntents.mockResolvedValue({ items: [intent], next_cursor: null, complete: true });
});

describe('FR-007 collection screens pass axe (WCAG 2.2 AA tags)', () => {
  it('fee drafts: loaded list, empty list and offline state', async () => {
    const loaded = wrap(<FeeDraftsPage />);
    expect(await screen.findByText('Tuition')).toBeInTheDocument();
    expect(await violations(loaded.container)).toHaveNoViolations();
    loaded.unmount();

    api.listFeeDrafts.mockResolvedValue({ items: [], next_cursor: null, complete: true });
    const empty = wrap(<FeeDraftsPage />);
    expect(await screen.findByText('No fee drafts yet')).toBeInTheDocument();
    expect(await violations(empty.container)).toHaveNoViolations();
    empty.unmount();

    online.value = false;
    const offline = wrap(<FeeDraftsPage />);
    expect(await violations(offline.container)).toHaveNoViolations();
  });

  it('issue invoices and apply payment: their empty states', async () => {
    const issue = wrap(<ObligationIssuePage />);
    expect(await screen.findByText('Choose a published fee version')).toBeInTheDocument();
    expect(await violations(issue.container)).toHaveNoViolations();
    issue.unmount();

    const settle = wrap(<SettlementAllocationPage />);
    expect(await screen.findByText('No payment chosen')).toBeInTheDocument();
    expect(await violations(settle.container)).toHaveNoViolations();
  });

  it('provider operations with its refund and dispute panels', async () => {
    const page = wrap(<ProviderOperationsPage />);
    expect(await screen.findByText('UGX 500.00')).toBeInTheDocument();
    expect(await screen.findByText(/TZS\s*300\.00/)).toBeInTheDocument();
    expect(await violations(page.container)).toHaveNoViolations();
  });

  it('the harness really detects a violation (positive control)', async () => {
    const bad = render(<button type="button" />);
    const results = await violations(bad.container);
    expect(results.violations.map((v) => v.id)).toContain('button-name');
  });
});
