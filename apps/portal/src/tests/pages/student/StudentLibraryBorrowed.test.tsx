import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ formatCurrency: (amount: string) => `CUR ${amount}` }),
}));

import { BorrowedBooksList } from '@/pages/student/StudentLibraryBorrowed';
import type { BorrowedBook, DueStatus } from '@/pages/student/hooks/useStudentLibrary.types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BorrowedBooksList', () => {
  it('shows the not-borrowed empty state and no stats when the student has no loans', () => {
    const getDueStatus = vi.fn();
    const { getByText, queryByText } = wrap(
      <BorrowedBooksList borrowedBooks={[]} borrowedStats={{ total: 0, overdue: 0, totalFines: '0.00' }} getDueStatus={getDueStatus} />,
    );
    expect(getByText("You haven't borrowed any books")).toBeTruthy();
    expect(queryByText('Currently Borrowed')).toBeNull();
    expect(getDueStatus).not.toHaveBeenCalled();
  });

  it('lists an overdue loan with its due status, fine and return warning, plus the stats summary', () => {
    const getDueStatus = vi.fn((): DueStatus => ({ text: 'Overdue by 4 days', variant: 'destructive', urgent: true }));
    const book: BorrowedBook = {
      id: 'tx1', book_id: 'b1', student_id: 's1', issue_date: '2026-03-01', due_date: '2026-03-15',
      status: 'issued', fine_amount: '40.00',
      book: { id: 'b1', tenant_id: 't1', title: 'Things Fall Apart', author: 'Chinua Achebe' },
    };
    const { getByText } = wrap(
      <BorrowedBooksList borrowedBooks={[book]} borrowedStats={{ total: 1, overdue: 1, totalFines: '40.00' }} getDueStatus={getDueStatus} />,
    );
    expect(getDueStatus).toHaveBeenCalledWith('2026-03-15');
    expect(getByText('Things Fall Apart')).toBeTruthy();
    expect(getByText('Chinua Achebe')).toBeTruthy();
    expect(getByText('Overdue by 4 days')).toBeTruthy();
    expect(getByText('Fine: CUR 40.00')).toBeTruthy();
    expect(getByText(/Please return this book to the library immediately/)).toBeTruthy();
    expect(getByText('Currently Borrowed')).toBeTruthy();
    expect(getByText('CUR 40.00')).toBeTruthy();
  });
});
