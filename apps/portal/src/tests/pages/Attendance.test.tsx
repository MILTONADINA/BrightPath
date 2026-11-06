/**
 * Tests for Attendance page
 */
import { afterEach, describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-trigger-${value}`}>{children}</button>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
}));

let mockStats: Record<string, number> | undefined = undefined;
let requestedDate: string | undefined;
vi.mock('@/hooks/useAttendanceStats', () => ({
  useSchoolAttendanceStats: (date?: string) => {
    requestedDate = date;
    return { data: mockStats };
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1' }, user: { id: 'u1' }, roles: [{ role: 'principal' }], hasRole: () => true }),
}));

const tenant = vi.hoisted(() => ({ timezone: 'Africa/Nairobi' }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: tenant.timezone }, isLoading: false }),
}));

vi.mock('@/components/attendance/MarkAttendanceTab', () => ({
  MarkAttendanceTab: () => <div data-testid="mark-attendance-tab">MarkAttendanceTab</div>,
}));

vi.mock('@/components/attendance/AttendanceSessionsTab', () => ({
  AttendanceSessionsTab: () => <div data-testid="sessions-tab">AttendanceSessionsTab</div>,
}));

vi.mock('@/components/attendance/AttendanceReportsTab', () => ({
  AttendanceReportsTab: () => <div data-testid="reports-tab">AttendanceReportsTab</div>,
}));

import Attendance from '@/pages/Attendance';

describe('Attendance page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStats = undefined;
    requestedDate = undefined;
    tenant.timezone = 'Africa/Nairobi';
  });

  afterEach(() => vi.useRealTimers());

  it('renders the page heading', () => {
    render(<Attendance />);
    expect(screen.getByText('Attendance Management')).toBeInTheDocument();
  });

  it('renders the page description', () => {
    render(<Attendance />);
    expect(screen.getByText(/Mark and track student attendance/i)).toBeInTheDocument();
  });

  it('shows zero stats when no data', () => {
    render(<Attendance />);
    // Sessions, Present, Absent all show 0
    const zeros = screen.getAllByText('0');
    expect(zeros.length).toBeGreaterThanOrEqual(3);
  });

  it('shows stats when data is available', () => {
    // Stats now come from the real useSchoolAttendanceStats shape:
    // { total, present, absent, attendanceRate }.
    mockStats = {
      total: 135,
      present: 120,
      absent: 15,
      attendanceRate: 88.9,
    };
    render(<Attendance />);
    expect(screen.getByText('135')).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
    expect(screen.getByText('88.9%')).toBeInTheDocument();
  });

  it('renders stat card labels', () => {
    render(<Attendance />);
    // First card now surfaces total records (not sessions) for the day.
    expect(screen.getByText('Records Today')).toBeInTheDocument();
    expect(screen.getByText('Present')).toBeInTheDocument();
    expect(screen.getByText('Absent')).toBeInTheDocument();
    expect(screen.getByText('Attendance Rate')).toBeInTheDocument();
  });

  it('renders all tab triggers', () => {
    render(<Attendance />);
    expect(screen.getByTestId('tab-trigger-mark')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-sessions')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-reports')).toBeInTheDocument();
  });

  it('renders tab trigger labels', () => {
    render(<Attendance />);
    expect(screen.getByText('Mark Attendance')).toBeInTheDocument();
    expect(screen.getByText('Sessions')).toBeInTheDocument();
    expect(screen.getByText('Reports')).toBeInTheDocument();
  });

  it('renders child tab components', () => {
    render(<Attendance />);
    expect(screen.getByTestId('mark-attendance-tab')).toBeInTheDocument();
    expect(screen.getByTestId('sessions-tab')).toBeInTheDocument();
    expect(screen.getByTestId('reports-tab')).toBeInTheDocument();
  });

  it('renders tabs container', () => {
    render(<Attendance />);
    expect(screen.getByTestId('tabs')).toBeInTheDocument();
    expect(screen.getByTestId('tabs-list')).toBeInTheDocument();
  });

  it('requests stats for the tenant calendar day, not UTC', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    tenant.timezone = 'Pacific/Kiritimati';

    render(<Attendance />);

    expect(requestedDate).toBe('2026-08-22');
  });
});
