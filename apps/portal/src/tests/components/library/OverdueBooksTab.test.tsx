import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const toastSuccess = vi.fn();
const authState = vi.hoisted(() => ({
  profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' } as any,
}));
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: authState.profile, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: authState.profile?.tenant_id, getCurrentTenantId: () => authState.profile?.tenant_id }) }));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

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
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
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
    authState.profile = { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' };
    fetchOverdueBooksList.mockResolvedValue([]);
  });

  it('shows a zero summary only after a successful empty read', async () => {
    wrap(<OverdueBooksTab />);
    expect(await screen.findByText('No overdue books found - Great job!')).toBeInTheDocument();
    expect(screen.getByText('Summary')).toBeInTheDocument();
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
  });

  it('renders a retryable failure instead of congratulating during an outage', async () => {
    fetchOverdueBooksList.mockRejectedValueOnce(new Error('overdue unavailable'));
    wrap(<OverdueBooksTab />);
    expect(await screen.findByText('Failed to load overdue books')).toBeInTheDocument();
    expect(screen.queryByText(/Great job/)).toBeNull();
  });

  it('loads for a tenant-scoped legacy profile even when school_id is absent', async () => {
    authState.profile = { id: 'u1', tenant_id: 't1', full_name: 'Test User' };
    wrap(<OverdueBooksTab />);
    await waitFor(() => expect(fetchOverdueBooksList).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('School context unavailable')).toBeNull();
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
        students: { id: 'student-uuid', admission_number: 'ADM-1' }, student_name: 'Jane',
        borrower: { id: 'student-uuid', type: 'student', name: 'Jane Doe', identifier: 'ADM-1', email: 'jane@example.test', phone: '+254700000001' },
        student_email: 'jane@example.test', student_phone: '+254700000001', days_overdue: 10,
      },
    ]);
    wrap(<OverdueBooksTab />);
    // aria-label + title carry the honest "coming soon" affordance (the real
    // Button receives disabled={true}; the mock surfaces these string attrs).
    const btn = await waitFor(() => screen.getByLabelText('Send reminder (coming soon)'));
    expect(btn).toBeTruthy();
    expect(btn).toHaveAttribute('title', 'Reminders coming soon');
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    expect(screen.getByText('ADM-1')).toBeInTheDocument();
    expect(screen.queryByText('student-uuid')).toBeNull();
  });
});
