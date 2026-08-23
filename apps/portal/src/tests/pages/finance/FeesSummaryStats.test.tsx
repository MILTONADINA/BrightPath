import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { FeesSummaryStats } from '@/pages/finance/FeesSummaryStats';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FeesSummaryStats', () => {
  it('renders FeesSummaryStats without crashing', () => {
    const { container } = wrap(<FeesSummaryStats stats={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('renders missing measurements as unavailable instead of plausible zeroes', () => {
    wrap(<FeesSummaryStats stats={undefined} />);
    expect(screen.getAllByText('—')).toHaveLength(4);
    expect(screen.queryByText('+0%')).toBeNull();
  });

  it('preserves the sign of measured collection impact', () => {
    const { rerender } = wrap(<FeesSummaryStats stats={{ collectionImpact: -7 }} />);
    expect(screen.getByText('-7%')).toBeTruthy();
    expect(screen.queryByText('+-7%')).toBeNull();
    rerender(<QueryClientProvider client={qc}><MemoryRouter><FeesSummaryStats stats={{ collectionImpact: 4 }} /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByText('+4%')).toBeTruthy();
  });
});
