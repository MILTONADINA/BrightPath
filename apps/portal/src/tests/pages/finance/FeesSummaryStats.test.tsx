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

  it('renders the measured delivery and failure fields from the API contract', () => {
    wrap(
      <FeesSummaryStats
        stats={{ total_sent: 12, total_delivered: 9, total_failed: 3, delivery_rate: 75 }}
      />,
    );
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
  });
});
