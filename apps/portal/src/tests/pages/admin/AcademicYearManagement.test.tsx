import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const calendarReads = vi.hoisted(() => ({
  years: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
  terms: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
}));
vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => calendarReads.years,
  useTerms: () => calendarReads.terms,
  useCreateAcademicYear: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ children, ...props }: any) => <div data-testid="checkbox" {...props}>{children}</div>
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ children, ...props }: any) => <div data-testid="emptystate" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div data-testid="calendar-error">{title}<button onClick={retry}>Retry</button></div>,
}));

import AcademicYearManagement from '@/pages/admin/AcademicYearManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AcademicYearManagement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    calendarReads.years = { data: [], isLoading: false, error: null, refetch: vi.fn() };
    calendarReads.terms = { data: [], isLoading: false, error: null, refetch: vi.fn() };
  });

  it('renders without crashing', () => {
    const { container } = wrap(<AcademicYearManagement />);
    expect(container).toBeTruthy();
  });

  it.each(['years', 'terms'] as const)('renders and retries a %s rejection before calendar KPIs', (key) => {
    calendarReads[key].error = new Error(`${key} outage`);
    wrap(<AcademicYearManagement />);
    expect(screen.getByTestId('calendar-error')).toHaveTextContent('Academic calendar unavailable');
    expect(screen.queryByText('Total Years')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(calendarReads[key].refetch).toHaveBeenCalledTimes(1);
  });
});
