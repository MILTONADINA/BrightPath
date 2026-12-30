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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/api/scheduling', () => ({
  fetchAllTimetableEntries: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

import AdvancedScheduling from '@/pages/scheduling/AdvancedScheduling';
import { fetchAllTimetableEntries } from '@/lib/api/scheduling';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('AdvancedScheduling', () => {
  it('INV-TRUTH-001: distinguishes a schedule outage from an empty grid', async () => { vi.mocked(fetchAllTimetableEntries).mockRejectedValueOnce(new Error('offline')); const { findByTestId, queryByText } = wrap(<AdvancedScheduling />); expect(await findByTestId('read-error')).toBeTruthy(); expect(queryByText('Weekly Timetable')).toBeNull(); });
  it('shows "Loading schedule..." and then the Weekly Timetable grid (no error) for an empty schedule', async () => {
    vi.mocked(fetchAllTimetableEntries).mockResolvedValue([]);
    const { getByText, findByRole, queryByText, queryByTestId } = wrap(<AdvancedScheduling />);
    expect(getByText('Loading schedule...')).toBeInTheDocument();
    expect(await findByRole('table')).toBeInTheDocument();
    expect(getByText('Weekly Timetable')).toBeInTheDocument();
    expect(queryByText('Loading schedule...')).toBeNull();
    expect(queryByTestId('read-error')).toBeNull();
    expect(fetchAllTimetableEntries).toHaveBeenCalledWith();
  });

  it('places entries whose @db.Time comes as an ISO datetime into the matching slot', async () => {
    // Prisma serializes @db.Time as "1970-01-01T08:00:00.000Z"; the grid must
    // extract the wall-clock HH:mm so it matches the 08:00-09:00 slot. The old
    // slice(0,5) yielded "1970-" and left the grid permanently empty.
    vi.mocked(fetchAllTimetableEntries).mockResolvedValue([
      {
        id: 'e1',
        day_of_week: 'monday',
        period_number: 1,
        start_time: '1970-01-01T08:00:00.000Z',
        end_time: '1970-01-01T09:00:00.000Z',
        subjects: { code: 'MATH101', name: 'Math' },
        class_sections: { name: 'Grade 5A' },
        room: 'Room 12',
      },
    ]);
    const { findByText } = wrap(<AdvancedScheduling />);
    expect(await findByText('MATH101')).toBeTruthy();
    expect(await findByText('Grade 5A')).toBeTruthy();
    expect(await findByText('Room 12')).toBeTruthy();
  });
});
