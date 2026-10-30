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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import { ChildAttendanceStatsCards } from '@/pages/parent/ChildAttendanceStatsCards';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultStats = { present: 20, absent: 2, late: 1, excused: 1, halfDay: 4, rate: 95 };

describe('ChildAttendanceStatsCards', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ChildAttendanceStatsCards stats={defaultStats} />);
    expect(container).toBeTruthy();
  });

  it('displays attendance rate', () => {
    const { getByText } = wrap(<ChildAttendanceStatsCards stats={defaultStats} />);
    expect(getByText('95%')).toBeTruthy();
  });

  it('displays present count', () => {
    const { getByText } = wrap(<ChildAttendanceStatsCards stats={defaultStats} />);
    expect(getByText('20')).toBeTruthy();
  });

  it('displays absent count', () => {
    const { getByText } = wrap(<ChildAttendanceStatsCards stats={defaultStats} />);
    expect(getByText('2')).toBeTruthy();
  });

  it('renders six stat cards', () => {
    const { getAllByTestId } = wrap(<ChildAttendanceStatsCards stats={defaultStats} />);
    expect(getAllByTestId('card').length).toBe(6);
  });

  it('displays the half day count', () => {
    const { getByText } = wrap(<ChildAttendanceStatsCards stats={defaultStats} />);
    expect(getByText('Half day')).toBeTruthy();
    expect(getByText('4')).toBeTruthy();
  });

  it('displays all stat labels', () => {
    const { getByText } = wrap(<ChildAttendanceStatsCards stats={defaultStats} />);
    expect(getByText('Attendance Rate')).toBeTruthy();
    expect(getByText('Present')).toBeTruthy();
    expect(getByText('Absent')).toBeTruthy();
    expect(getByText('Late')).toBeTruthy();
    expect(getByText('Excused')).toBeTruthy();
  });
});
