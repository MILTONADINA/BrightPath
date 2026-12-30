import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/constants/attendance', () => ({
  ATTENDANCE_STATUS_VALUES: { PRESENT: 'present' },
}));

const fetchAttendanceSessions = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/attendance', () => ({
  fetchAttendanceSessions: (...args: unknown[]) => fetchAttendanceSessions(...args),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

import { AttendanceSessionsList } from '@/components/attendance/AttendanceSessionsList';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AttendanceSessionsList', () => {
  const emptyPage = { data: [], meta: { total: 0, limit: 20, hasMore: false, nextCursor: null } };

  it('shows five loading skeletons, requests the first page of 20, then the empty state', async () => {
    fetchAttendanceSessions.mockReset();
    fetchAttendanceSessions.mockResolvedValue(emptyPage);
    wrap(<AttendanceSessionsList />);
    expect(screen.getAllByTestId('skeleton')).toHaveLength(5);
    expect(await screen.findByText('No attendance sessions found')).toBeInTheDocument();
    expect(fetchAttendanceSessions).toHaveBeenCalledExactlyOnceWith(20, undefined);
    expect(screen.queryByTestId('skeleton')).toBeNull();
  });

  it('uses only fields the session response actually supplies', async () => {
    fetchAttendanceSessions.mockResolvedValue({
      data: [{
        id: 'session-1',
        date: '2026-08-24',
        class_sections: { id: 'class-1', name: 'Form 2 East' },
        profiles: { full_name: 'Grace Hopper' },
        attendance_records: [{ status: 'present' }],
      }],
      meta: { total: 1, limit: 20, hasMore: false, nextCursor: null },
    });
    const { container } = wrap(<AttendanceSessionsList />);
    expect(await screen.findByText('Form 2 East')).toBeInTheDocument();
    expect(container.textContent).not.toContain('Course');
    expect(container.textContent).not.toContain('Type');
    expect(container.textContent).not.toContain('Regular');
    expect(container.textContent).not.toContain('General');
  });

  it('pages on demand: Load more requests the next page with its cursor', async () => {
    fetchAttendanceSessions.mockReset();
    fetchAttendanceSessions
      .mockResolvedValueOnce({
        data: [{ id: 'session-1', date: '2026-08-24', class_sections: { id: 'class-1', name: 'Form 2 East' } }],
        meta: { total: 2, limit: 20, hasMore: true, nextCursor: 'session-1' },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'session-2', date: '2026-08-23', class_sections: { id: 'class-2', name: 'Form 3 West' } }],
        meta: { total: 2, limit: 20, hasMore: false, nextCursor: null },
      });
    wrap(<AttendanceSessionsList />);
    expect(await screen.findByText('Form 2 East')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Load more'));
    expect(await screen.findByText('Form 3 West')).toBeInTheDocument();
    expect(fetchAttendanceSessions).toHaveBeenNthCalledWith(2, 20, 'session-1');
    expect(screen.queryByText('Load more')).toBeNull();
  });

  it('does not present a failed session read as no sessions', async () => {
    fetchAttendanceSessions.mockRejectedValue(new Error('session read failed'));
    wrap(<AttendanceSessionsList />);
    expect(await screen.findByText('Attendance sessions unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No attendance sessions found')).toBeNull();
  });
});
