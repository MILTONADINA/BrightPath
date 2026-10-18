/**
 * INV-TRUTH-001 regression guard for /admin/entitlements.
 *
 * The page destructured `error` from `useEntitlements()`, which returns no such
 * key — so `if (error)` was unreachable code by construction and NO read
 * failure could ever produce an error state. Meanwhile `planCatalog?.tier_name
 * || "Free"` and `subscription?.status || "Active"` turned the nulls an outage
 * produces into confident plan facts: an Enterprise tenant whose
 * GET /entitlements/subscription was down was shown Plan "Free", Status
 * "Active".
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

// The real service throws on a failed read; the hook drops that rejection.
const mockGetTenantEntitlements = vi.fn();
vi.mock('@/lib/entitlements/entitlementsService', () => ({
  getTenantEntitlements: (...args: unknown[]) => mockGetTenantEntitlements(...args),
}));

// `getTenantSubscription` catches and returns null on failure, so this is what
// the page sees during an outage: no subscription, no plan catalog.
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({
    subscription: null,
    planCatalog: null,
    entitlements: [],
    isLoading: false,
    hasFeature: vi.fn(),
    getLimit: vi.fn(),
    checkAccess: vi.fn(),
    hasPlan: () => false,
  }),
}));

import EntitlementsPage from '@/pages/admin/EntitlementsPage';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('EntitlementsPage — INV-TRUTH-001', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders an error state when the entitlements read fails', async () => {
    mockGetTenantEntitlements.mockRejectedValue(new Error('entitlements service down'));

    wrap(<EntitlementsPage />);

    await waitFor(() =>
      expect(screen.getByText(/Failed to load entitlements/i)).toBeTruthy(),
    );
    // and the fabricated plan facts are NOT on screen
    expect(screen.queryByText('Free')).toBeNull();
    expect(screen.queryByText('Active')).toBeNull();
  });

  it('shows plan and status as unknown, never "Free" / "Active", when unconfirmed', async () => {
    mockGetTenantEntitlements.mockResolvedValue([]);

    wrap(<EntitlementsPage />);

    await waitFor(() => expect(screen.getByText('Plan')).toBeTruthy());
    expect(screen.queryByText('Free')).toBeNull();
    expect(screen.queryByText('Active')).toBeNull();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByText(/subscription could not be confirmed/i),
    ).toBeTruthy();
  });
});
