import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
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

const family = vi.hoisted(() => ({
  children: [] as Array<{ id: string; admission_number: string; profiles: { id: string; full_name: string } }>,
  parentArg: [] as string[],
  getAttendanceRecords: vi.fn(),
}));
vi.mock('@/hooks/useStudents', () => ({
  useChildrenForParent: (parentId: string) => {
    family.parentArg.push(parentId);
    return { data: family.children, isLoading: false, error: null, refetch: vi.fn() };
  },
}));

vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: { getAttendanceRecords: family.getAttendanceRecords },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/pages/parent/ChildAttendanceStatsCards', () => ({
  ChildAttendanceStatsCards: (props: any) => <div data-testid="ChildAttendanceStatsCards">{props.children || 'ChildAttendanceStatsCards'}</div>
}));

vi.mock('@/pages/parent/ChildAttendanceCalendar', () => ({
  ChildAttendanceCalendar: (props: any) => <div data-testid="ChildAttendanceCalendar">{props.children || 'ChildAttendanceCalendar'}</div>
}));

vi.mock('@/pages/parent/ChildAttendanceDetailList', () => ({
  ChildAttendanceDetailList: (props: any) => <div data-testid="ChildAttendanceDetailList">{props.children || 'ChildAttendanceDetailList'}</div>
}));

import ChildAttendance from '@/pages/parent/ChildAttendance';
import { endOfMonth, format, startOfMonth } from 'date-fns';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ChildAttendance', () => {
  beforeEach(() => {
    family.children = [];
    family.parentArg = [];
    family.getAttendanceRecords.mockReset();
    family.getAttendanceRecords.mockResolvedValue([]);
  });

  it('tells a parent with no linked children to contact the school and fetches no attendance', () => {
    const { getByText } = wrap(<ChildAttendance />);
    expect(getByText("My Child's Attendance")).toBeTruthy();
    expect(getByText(/No children found\. Please contact the school administrator/)).toBeTruthy();
    expect(family.parentArg[0]).toBe('u1');
    expect(family.getAttendanceRecords).not.toHaveBeenCalled();
  });

  it('auto-selects the only child and fetches that child\'s attendance for the current month', async () => {
    family.children = [{ id: 'stu-1', admission_number: 'A1', profiles: { id: 'p1', full_name: 'Ada Obi' } }];
    const now = new Date();
    const { getByTestId } = wrap(<ChildAttendance />);
    await waitFor(() => expect(family.getAttendanceRecords).toHaveBeenCalledWith(
      'stu-1', 't1', format(startOfMonth(now), 'yyyy-MM-dd'), format(endOfMonth(now), 'yyyy-MM-dd'),
    ));
    expect(getByTestId('ChildAttendanceStatsCards')).toBeTruthy();
  });
});
