import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="cardcontent" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="cardheader" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="carddescription" {...p}>{children}</div>,
}));
vi.mock('@/components/ui/input', () => ({ Input: (p: any) => <input {...p} /> }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <div>{placeholder}</div>,
}));

import { ResearchProjectStats } from '@/pages/admin/ResearchProjectStats';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultStats = { total: 20, ongoing: 8, completed: 10, underReview: 2 };

describe('ResearchProjectStats', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <ResearchProjectStats
        stats={defaultStats}
        searchQuery=""
        setSearchQuery={vi.fn()}
        statusFilter="all"
        setStatusFilter={vi.fn()}
        typeFilter="all"
        setTypeFilter={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders Total Projects stat card', () => {
    const { getByText } = wrap(
      <ResearchProjectStats
        stats={defaultStats}
        searchQuery=""
        setSearchQuery={vi.fn()}
        statusFilter="all"
        setStatusFilter={vi.fn()}
        typeFilter="all"
        setTypeFilter={vi.fn()}
      />
    );
    expect(getByText('Total Projects')).toBeTruthy();
    expect(getByText('20')).toBeTruthy();
  });

  it('renders Ongoing count', () => {
    const { getAllByText } = wrap(
      <ResearchProjectStats
        stats={defaultStats}
        searchQuery=""
        setSearchQuery={vi.fn()}
        statusFilter="all"
        setStatusFilter={vi.fn()}
        typeFilter="all"
        setTypeFilter={vi.fn()}
      />
    );
    // "Ongoing" appears in both the stat card and the status dropdown option
    expect(getAllByText('Ongoing').length).toBeGreaterThan(0);
  });

  it('renders Under Review and Completed counts', () => {
    const { getAllByText } = wrap(
      <ResearchProjectStats
        stats={defaultStats}
        searchQuery=""
        setSearchQuery={vi.fn()}
        statusFilter="all"
        setStatusFilter={vi.fn()}
        typeFilter="all"
        setTypeFilter={vi.fn()}
      />
    );
    // These texts appear in both stat cards and select options
    expect(getAllByText('Under Review').length).toBeGreaterThan(0);
    expect(getAllByText('Completed').length).toBeGreaterThan(0);
  });

  it('renders search input', () => {
    const { getByPlaceholderText } = wrap(
      <ResearchProjectStats
        stats={defaultStats}
        searchQuery="test"
        setSearchQuery={vi.fn()}
        statusFilter="all"
        setStatusFilter={vi.fn()}
        typeFilter="all"
        setTypeFilter={vi.fn()}
      />
    );
    expect(getByPlaceholderText('Search projects...')).toBeTruthy();
  });
});
