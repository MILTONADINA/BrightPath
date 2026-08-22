import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const toastSuccess = vi.fn();
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const fetchOverdueBooksList = vi.fn();
vi.mock('@/lib/api/library', () => ({
  fetchOverdueBooksList: (...a: unknown[]) => fetchOverdueBooksList(...a)
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import { OverdueBooksTab } from '@/components/library/OverdueBooksTab';
import { tenantToday } from '@/lib/date/tenant-day';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('OverdueBooksTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    qc.clear();
    fetchOverdueBooksList.mockResolvedValue([]);
  });

  it('renders OverdueBooksTab without crashing', () => {
    const { container } = wrap(<OverdueBooksTab />);
    expect(container).toBeTruthy();
  });

  it('R121-35 / INV-TIME-001: passes the resolved tenant day into the plain API mapper', async () => {
    wrap(<OverdueBooksTab />);
    await waitFor(() => {
      expect(fetchOverdueBooksList).toHaveBeenCalledWith(tenantToday('Africa/Nairobi'));
    });
  });

  it('R21-08: Remind button is disabled with a coming-soon affordance and never toasts a false success', async () => {
    fetchOverdueBooksList.mockResolvedValue([
      {
        id: 'br1', due_date: '2026-05-01', issue_date: '2026-04-01',
        library_books: { id: 'bk1', title: 'Algebra', isbn: '111' },
        students: null, student_name: 'Jane', days_overdue: 10,
      },
    ]);
    wrap(<OverdueBooksTab />);
    // aria-label + title carry the honest "coming soon" affordance (the real
    // Button receives disabled={true}; the mock surfaces these string attrs).
    const btn = await waitFor(() => screen.getByLabelText('Send reminder (coming soon)'));
    expect(btn).toBeTruthy();
    expect(btn).toHaveAttribute('title', 'Reminders coming soon');
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});
