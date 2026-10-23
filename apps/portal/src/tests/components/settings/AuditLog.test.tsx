import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const useActivityPage = vi.fn();
vi.mock('@/hooks/useActivityFeed', () => ({
  useActivityPage: (input: unknown) => useActivityPage(input),
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => (
    <div data-testid="scrollarea" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <div data-testid="badge" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => (
    <div data-testid="skeleton" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => (
    <button data-testid="button" {...props}>
      {children}
    </button>
  ),
}));

import { AuditLog } from '@/components/settings/AuditLog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('AuditLog', () => {
  const refetch = vi.fn();

  beforeEach(() => {
    useActivityPage.mockReset().mockReturnValue({
      data: { data: [], meta: { limit: 50, hasMore: false, nextCursor: null } },
      isLoading: false,
      error: null,
      refetch,
    });
    refetch.mockClear();
  });

  it('renders AuditLog without crashing', () => {
    const { container } = wrap(<AuditLog />);
    expect(container).toBeTruthy();
  });

  it('does not present an inert filter action', () => {
    wrap(<AuditLog />);
    expect(screen.queryByLabelText('Filter activities')).toBeNull();
  });

  it('sends search and page state to the server and reports authoritative completeness', () => {
    useActivityPage.mockReturnValue({
      data: {
        data: [
          {
            id: 'a1',
            entity_type: 'student',
            action: 'updated',
            created_at: new Date().toISOString(),
          },
        ],
        meta: { limit: 50, hasMore: true, nextCursor: 'cursor-2' },
      },
      isLoading: false,
      error: null,
      refetch,
    });
    wrap(<AuditLog />);
    expect(screen.getByText('Showing 1 matching entries')).toBeTruthy();
    fireEvent.change(screen.getByTestId('input'), { target: { value: 'fee' } });
    expect(useActivityPage).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'fee' }));
  });

  it('walks forward with the server cursor and back through the cursors already seen', () => {
    useActivityPage.mockReturnValue({
      data: {
        data: [{ id: 'a1', entity_type: 'student', action: 'updated', created_at: new Date().toISOString() }],
        meta: { limit: 50, hasMore: true, nextCursor: 'cursor-2' },
      },
      isLoading: false,
      error: null,
      refetch,
    });
    wrap(<AuditLog />);
    expect(useActivityPage).toHaveBeenLastCalledWith(expect.objectContaining({ after: '' }));
    fireEvent.click(screen.getByText('Next'));
    expect(useActivityPage).toHaveBeenLastCalledWith(expect.objectContaining({ after: 'cursor-2' }));
    fireEvent.click(screen.getByText('Previous'));
    expect(useActivityPage).toHaveBeenLastCalledWith(expect.objectContaining({ after: '' }));
  });

  it('shows a retryable failure instead of an empty register', () => {
    useActivityPage.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('offline'),
      refetch,
    });
    wrap(<AuditLog />);
    expect(screen.getByText('Audit log unavailable')).toBeTruthy();
    expect(screen.queryByText('No activities recorded')).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
