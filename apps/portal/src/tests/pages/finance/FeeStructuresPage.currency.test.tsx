/**
 * Money is per-currency in BrightPath: a tenant's fee ledger may be KES, NGN,
 * USD or any other ISO-4217 code. FeeStructuresPage used to label EVERY figure
 * with a hardcoded "$", so a Kenyan school's KSh 15,000 term fee rendered as
 * "$15,000" — a ~130x misstatement of what a parent owes.
 *
 * These tests render the real page against real formatter code (only the data
 * hooks are stubbed) and assert the rendered TEXT, so they fail if the "$"
 * ever comes back or the tenant unit stops reaching the labels.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const structuresState = { data: null as unknown, isLoading: false, error: null as unknown };
const statsState = { data: null as unknown, isLoading: false, error: null as unknown };

vi.mock('@/hooks/queries/useFinancial', () => ({
  useFeeStructures: () => structuresState,
  useFeeStats: () => statsState,
}));

import FeeStructuresPage from '@/pages/finance/FeeStructuresPage';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <FeeStructuresPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

function setData(currency: string | null) {
  structuresState.data = [
    { id: 'f1', name: 'Tuition', category: 'tuition', amount: 15000 },
  ];
  structuresState.isLoading = false;
  structuresState.error = null;
  statsState.data = {
    currency,
    totalInvoiced: 120000,
    totalCollected: 90000,
    totalOutstanding: 30000,
    collectionRate: 75,
    invoiceCount: 12,
    paidInvoices: 9,
    overdueInvoices: 1,
  };
  statsState.isLoading = false;
  statsState.error = null;
}

describe('FeeStructuresPage currency labelling', () => {
  beforeEach(() => {
    structuresState.data = null;
    statsState.data = null;
    structuresState.isLoading = false;
    statsState.isLoading = false;
  });

  it('labels a KES tenant with KSh — never a dollar sign', () => {
    setData('KES');
    const { container } = wrap();

    expect(container.textContent).toContain('KSh 120,000');
    expect(container.textContent).toContain('KSh 90,000');
    expect(container.textContent).toContain('KSh 30,000');
    // The fee-structure row amount is in the same tenant unit.
    expect(container.textContent).toContain('KSh 15,000');
    expect(container.textContent).not.toContain('$');
  });

  it('labels an NGN tenant with the naira sign', () => {
    setData('NGN');
    const { container } = wrap();

    expect(container.textContent).toContain('₦ 120,000');
    expect(container.textContent).toContain('₦ 15,000');
    expect(container.textContent).not.toContain('$');
  });

  it('still shows a dollar sign only for an actual USD tenant', () => {
    setData('USD');
    const { container } = wrap();

    expect(container.textContent).toContain('$ 120,000');
  });

  it('refuses to invent a denomination when the server named no currency', () => {
    setData(null);
    const { container } = wrap();

    expect(container.textContent).not.toContain('$');
    expect(container.textContent).toContain('Currency unavailable');
  });

  it('waits for the stats query rather than labelling with a guessed unit', () => {
    setData('KES');
    statsState.data = null;
    statsState.isLoading = true;
    wrap();

    // Loading spinner, not a figure with a made-up symbol.
    expect(screen.queryByText(/120,000/)).toBeNull();
  });
});
