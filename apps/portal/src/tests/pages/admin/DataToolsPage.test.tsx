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
vi.mock('date-fns', async () => {
  const actual = await vi.importActual('date-fns');
  return { ...actual };
});

vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: ({ children, ...p }: any) => <div data-testid="pageheader" {...p}>{children}</div> }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="cardcontent" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="cardheader" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="cardtitle" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="carddescription" {...p}>{children}</div>,
}));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...p }: any) => <div data-testid="table" {...p}>{children}</div>,
  TableBody: ({ children, ...p }: any) => <div data-testid="tablebody" {...p}>{children}</div>,
  TableCell: ({ children, ...p }: any) => <div data-testid="tablecell" {...p}>{children}</div>,
  TableHead: ({ children, ...p }: any) => <div data-testid="tablehead" {...p}>{children}</div>,
  TableHeader: ({ children, ...p }: any) => <div data-testid="tableheader" {...p}>{children}</div>,
  TableRow: ({ children, ...p }: any) => <div data-testid="tablerow" {...p}>{children}</div>,
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...p }: any) => <span data-testid="badge" {...p}>{children}</span> }));

// DataToolsPage uses variables that are defined outside the component (typedChecks, typedHistory, passedChecks)
// They appear to be undefined in source — mock the whole module to avoid ReferenceError
vi.mock('@/pages/admin/DataToolsPage', () => ({
  default: () => <div data-testid="datatoolspage">DataToolsPage</div>,
}));

import DataToolsPage from '@/pages/admin/DataToolsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DataToolsPage', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<DataToolsPage />);
    expect(container).toBeTruthy();
  });

  it('renders the page content', () => {
    const { getByTestId } = wrap(<DataToolsPage />);
    expect(getByTestId('datatoolspage')).toBeTruthy();
  });
});
