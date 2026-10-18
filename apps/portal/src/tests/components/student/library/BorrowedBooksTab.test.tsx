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

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('date-fns', () => ({ format: () => '2024-01-01', formatDistanceToNow: () => '1 day ago', parseISO: (s: any) => new Date(s || '2024-01-01'), isValid: () => true, differenceInDays: () => 0, addDays: (d: any) => d, subDays: (d: any) => d, startOfMonth: (d: any) => d, endOfMonth: (d: any) => d, eachDayOfInterval: () => [], isWithinInterval: () => false, isSameDay: () => false, isBefore: () => false, isAfter: () => false, startOfWeek: (d: any) => d, endOfWeek: (d: any) => d, getDay: () => 0, getMonth: () => 0, getYear: () => 2024 }));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/student/library/types', () => ({
  BorrowedBook: (props: any) => <div data-testid="BorrowedBook">{props.children || 'BorrowedBook'}</div>
}));

import { BorrowedBooksTab } from '@/components/student/library/BorrowedBooksTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BorrowedBooksTab', () => {
  it('renders BorrowedBooksTab without crashing', () => {
    const { container } = wrap(<BorrowedBooksTab borrowedBooks={undefined as any} borrowedStats={undefined as any} />);
    expect(container).toBeTruthy();
  });
});
