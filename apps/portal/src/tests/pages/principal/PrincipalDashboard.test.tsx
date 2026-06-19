import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/usePrincipalDashboard', () => ({
  usePrincipalDashboard: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/principal/PrincipalStatsGrid', () => ({
  PrincipalStatsGrid: ({ children, ...props }: any) => <div data-testid="principalstatsgrid" {...props}>{children}</div>
}));

import PrincipalDashboard from '@/pages/principal/PrincipalDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PrincipalDashboard', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<PrincipalDashboard />);
    expect(container).toBeTruthy();
  });

  // R6-18: the "Add Student" quick action must use ?action=new (the value
  // Students.tsx actually handles), matching the working AdminDashboard sibling.
  it('Add Student quick action navigates with ?action=new (handled by Students)', () => {
    wrap(<PrincipalDashboard />);
    fireEvent.click(screen.getByText('Add Student'));
    expect(mockNavigate).toHaveBeenCalledWith('/students?action=new');
    // guard against regression to the unhandled value
    expect(mockNavigate).not.toHaveBeenCalledWith('/students?action=add');
  });

  // R6-15 caller side: Send Announcement still deep-links with ?action=compose
  // (now honoured by the Communication page).
  it('Send Announcement quick action deep-links to ?action=compose', () => {
    wrap(<PrincipalDashboard />);
    fireEvent.click(screen.getByText('Send Announcement'));
    expect(mockNavigate).toHaveBeenCalledWith('/communication?action=compose');
  });
});
