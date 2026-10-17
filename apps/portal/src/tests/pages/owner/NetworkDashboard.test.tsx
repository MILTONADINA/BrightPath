import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFetchInstitutions, mockFetchStats } = vi.hoisted(() => ({
  mockFetchInstitutions: vi.fn(),
  mockFetchStats: vi.fn(),
}));

vi.mock('@/lib/api/owner', () => ({
  fetchNetworkDashboardStats: mockFetchStats,
  fetchOwnerInstitutions: mockFetchInstitutions,
}));

// The tenant's own formatter, used only when the server names no currency.
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ formatCurrency: (n: number) => `TENANT ${n}` }),
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (n: number, currency = 'KES') => `${currency} ${n}`,
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: () => <div data-testid="skeleton" />,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: any) => (
    <button type="button" onClick={onClick}>{children}</button>
  ),
}));

import NetworkDashboard from '@/pages/owner/NetworkDashboard';

const statsFixture = {
  total_institutions: 1,
  total_students: 321,
  total_staff: 44,
  total_revenue: '98765.00',
  // The backend narrows the aggregate to ONE denomination and states it.
  currency: 'NGN',
  collection_rate: 88,
};

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter><NetworkDashboard /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('NetworkDashboard', () => {
  beforeEach(() => {
    mockFetchStats.mockReset().mockResolvedValue(statsFixture);
    mockFetchInstitutions.mockReset().mockResolvedValue([
      { id: 'inst-tagged-1', name: 'Kisumu Tagged Academy' },
    ]);
  });

  it('keeps healthy metrics visible but marks institution data unavailable on rejection', async () => {
    mockFetchInstitutions.mockRejectedValue(new Error('institutions offline'));
    renderDashboard();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Institution data is unavailable');
    expect(screen.getByText('321')).toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    expect(screen.queryByText(/^0$/)).not.toBeInTheDocument();
    expect(screen.queryByText('Kisumu Tagged Academy')).not.toBeInTheDocument();

    const callsBeforeRetry = mockFetchInstitutions.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: /retry institution data/i }));
    await waitFor(() => {
      expect(mockFetchInstitutions.mock.calls.length).toBeGreaterThan(callsBeforeRetry);
    });
  });

  it('preserves a genuine empty institution response as zero with an empty message', async () => {
    mockFetchInstitutions.mockResolvedValue([]);
    renderDashboard();

    expect(await screen.findByText('No institutions found.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText(/^0$/)).toBeInTheDocument();
    expect(screen.queryAllByTestId('institution-row')).toHaveLength(0);
  });

  it('renders the tagged institution and the successful row count', async () => {
    renderDashboard();

    expect(await screen.findByText('Kisumu Tagged Academy')).toBeInTheDocument();
    expect(screen.getByText(/^1$/)).toBeInTheDocument();
    expect(screen.getAllByTestId('institution-row')).toHaveLength(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  /**
   * The tile read `${(stats?.total_revenue || 0).toLocaleString()}` — a literal
   * dollar sign over a sum the backend took across every currency the tenant
   * bills in. Both halves are fixed: the aggregate is narrowed server-side, and
   * the tile labels it with what the server said.
   */
  it("REGRESSION: labels network revenue in the SERVER's currency, not '$'", async () => {
    renderDashboard();
    await waitFor(() => expect(screen.getByText('NGN 98765.00')).toBeTruthy());
    expect(document.body.textContent).not.toContain('$98,765');
    expect(document.body.textContent).not.toContain('$98765');
  });

  it('falls back to the tenant formatter when the server names no unit', async () => {
    mockFetchStats.mockResolvedValue({ ...statsFixture, currency: null });
    renderDashboard();
    await waitFor(() => expect(screen.getByText('TENANT 98765.00')).toBeTruthy());
  });
});
