import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const statsAuth = vi.hoisted(() => ({
  profile: { id: 'u1', tenant_id: 't1', school_id: 'school-1', full_name: 'Test User' } as any,
}));
const fetchLibraryStatistics = vi.hoisted(() => vi.fn());

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: statsAuth.profile, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: statsAuth.profile?.tenant_id, getCurrentTenantId: () => statsAuth.profile?.tenant_id }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/library', () => ({
  fetchLibraryStatistics: (...args: unknown[]) => fetchLibraryStatistics(...args),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import { LibraryStatisticsTab } from '@/components/library/LibraryStatisticsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('LibraryStatisticsTab', () => {
  beforeEach(() => {
    qc.clear();
    vi.clearAllMocks();
    statsAuth.profile = { id: 'u1', tenant_id: 't1', school_id: 'school-1', full_name: 'Test User' };
    fetchLibraryStatistics.mockResolvedValue({
      totalBooks: 0, availableBooks: 0, issuedBooks: 0, overdueBooks: 0,
      totalTransactions: 0, activeIssues: 0, circulationRate: '0.0%', uniqueBorrowers: 0,
    });
  });

  it('renders LibraryStatisticsTab without crashing', () => {
    const { container } = wrap(<LibraryStatisticsTab />);
    expect(container).toBeTruthy();
  });

  it('renders an empty collection utilization as unmeasured, not 0%', async () => {
    wrap(<LibraryStatisticsTab />);
    expect(await screen.findByText('—')).toBeTruthy();
    expect(screen.queryByText('0%')).toBeNull();
  });

  it('renders a rejected read distinctly and never as no statistics', async () => {
    fetchLibraryStatistics.mockRejectedValueOnce(new Error('stats unavailable'));
    wrap(<LibraryStatisticsTab />);
    expect(await screen.findByText('Failed to load library statistics')).toBeInTheDocument();
    expect(screen.queryByText('No statistics available')).toBeNull();
  });

  it('uses physical copies as the denominator for a bounded utilization rate', async () => {
    fetchLibraryStatistics.mockResolvedValueOnce({
      totalBooks: 10, availableBooks: 6, issuedBooks: 4, overdueBooks: 1,
      totalTransactions: 30, activeIssues: 4, circulationRate: '40.0%', uniqueBorrowers: 3,
    });
    wrap(<LibraryStatisticsTab />);
    expect(await screen.findByText('Physical copies in collection')).toBeInTheDocument();
    expect(screen.getAllByText('40.0%').length).toBeGreaterThan(0);
    expect(screen.queryByText(/1[0-9]{2}\.\d%/)).toBeNull();
  });

  it('loads from tenant identity even when a legacy school_id is absent', async () => {
    statsAuth.profile = { id: 'u1', tenant_id: 't1', full_name: 'Test User' };
    wrap(<LibraryStatisticsTab />);
    expect(await screen.findByText('Library Statistics')).toBeInTheDocument();
    expect(screen.queryByText('School context unavailable')).toBeNull();
  });
});
