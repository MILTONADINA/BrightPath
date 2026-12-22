import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  slots: [] as any[],
  getStudentWithEnrollments: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useTimetable', () => ({
  useStudentTimetable: () => ({ data: h.slots, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: { getStudentWithEnrollments: h.getStudentWithEnrollments }
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => (
    <button data-testid="error-state" data-retryable={typeof retry === 'function'}>error-state</button>
  ),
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

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

// SlotRow renders the (already-normalised) slot time so the test can assert the
// @db.Time ISO value was collapsed to 'HH:mm' before it reaches the display.
vi.mock('@/pages/student/TimetableSlotCard', () => ({
  ClassBanner: (props: any) => <div data-testid="ClassBanner">{props.children || 'ClassBanner'}</div>,
  SlotRow: (props: any) => <div data-testid="SlotRow">{props.slot.start_time}-{props.slot.end_time}</div>
}));

import StudentTimetable from '@/pages/student/StudentTimetable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentTimetable', () => {
  beforeEach(() => {
    qc.clear();
    h.slots = [];
    h.getStudentWithEnrollments.mockReset().mockResolvedValue({ id: 's1', student_enrollments: [] });
  });

  it('shows skeletons, loads the signed-in student profile, then an empty-day message under every day tab', async () => {
    h.slots = [];
    const { getAllByTestId, findAllByText, queryByTestId, getByText } = wrap(<StudentTimetable />);
    expect(getAllByTestId('skeleton')).toHaveLength(2);
    const empties = await findAllByText(/^No classes scheduled for /);
    expect(h.getStudentWithEnrollments).toHaveBeenCalledExactlyOnceWith('u1');
    expect(empties).toHaveLength(getAllByTestId('tabstrigger').length);
    expect(getByText('No classes scheduled for Monday')).toBeTruthy();
    expect(queryByTestId('SlotRow')).toBeNull();
    expect(queryByTestId('skeleton')).toBeNull();
  });

  it('normalizes @db.Time ISO start/end to HH:mm before rendering slots', async () => {
    h.slots = [
      {
        id: 'e1',
        day_of_week: 'monday',
        start_time: '1970-01-01T08:00:00.000Z',
        end_time: '1970-01-01T08:40:00.000Z',
        subjects: { name: 'Math' },
      },
    ];
    const { findByTestId } = wrap(<StudentTimetable />);
    const row = await findByTestId('SlotRow');
    expect(row.textContent).toBe('08:00-08:40');
    expect(row.textContent).not.toContain('1970');
  });

  it('renders a retryable error instead of a missing profile when profile loading fails', async () => {
    h.getStudentWithEnrollments.mockRejectedValue(new Error('profile unavailable'));
    const { findByTestId, queryByTestId } = wrap(<StudentTimetable />);
    expect(await findByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByTestId('alert')).toBeNull();
  });
});
