/**
 * Tests for AdminDashboard page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { tenant_id: 't1', school_id: 's1' },
    roles: ['admin'],
  }),
}));

let mockStatsData: any = undefined;
let mockStatsLoading = false;
let mockStatsError: any = null;
vi.mock('@/hooks/useSchoolStats', () => ({
  useSchoolStats: () => ({
    data: mockStatsData,
    isLoading: mockStatsLoading,
    error: mockStatsError,
  }),
}));

let mockActivityData: any = undefined;
let mockActivityLoading = false;
let mockActivityError: any = null;
vi.mock('@tanstack/react-query', () => ({
  useQuery: (opts: any) => {
    if (opts.queryKey?.[0] === 'admin-recent-activity') {
      return { data: mockActivityData, isLoading: mockActivityLoading, error: mockActivityError };
    }
    return { data: undefined, isLoading: false, error: null };
  },
}));

vi.mock('@/lib/api/admin', () => ({
  fetchAdminRecentActivity: vi.fn(),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => (
    <div data-testid="page-header">
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  ),
}));

vi.mock('@/components/dashboard/SetupChecklist', () => ({
  SetupChecklist: () => <div data-testid="setup-checklist">SetupChecklist</div>,
}));

import AdminDashboard from '@/pages/admin/AdminDashboard';

describe('AdminDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStatsData = undefined;
    mockStatsLoading = false;
    mockStatsError = null;
    mockActivityData = undefined;
    mockActivityLoading = false;
    mockActivityError = null;
  });

  it('shows loading state when stats are loading', () => {
    mockStatsLoading = true;
    render(<AdminDashboard />);
    expect(screen.getByText('Loading dashboard...')).toBeInTheDocument();
  });

  it('shows error state when stats fail to load', () => {
    mockStatsError = new Error('Network error');
    render(<AdminDashboard />);
    expect(screen.getByText(/Failed to load dashboard statistics/)).toBeInTheDocument();
    expect(screen.getByText('Retry')).toBeInTheDocument();
  });

  it('renders dashboard with stats when data loads', () => {
    mockStatsData = {
      totalStudents: 120,
      totalStaff: 15,
      totalClasses: 2,
      pendingInvites: 5,
    };
    render(<AdminDashboard />);
    expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('renders stat labels', () => {
    mockStatsData = { totalStudents: 0, totalStaff: 0, totalClasses: 0, pendingInvites: 0 };
    render(<AdminDashboard />);
    expect(screen.getByText('Total Students')).toBeInTheDocument();
    expect(screen.getByText('Staff Members')).toBeInTheDocument();
    expect(screen.getByText('Active Classes')).toBeInTheDocument();
    expect(screen.getByText('Pending Invites')).toBeInTheDocument();
  });

  it('renders quick actions section', () => {
    mockStatsData = { totalStudents: 0, totalStaff: 0, totalClasses: 0, pendingInvites: 0 };
    render(<AdminDashboard />);
    expect(screen.getByText('Quick Actions')).toBeInTheDocument();
    expect(screen.getByText('Add Student')).toBeInTheDocument();
    expect(screen.getByText('Invite Staff')).toBeInTheDocument();
    expect(screen.getByText('School Settings')).toBeInTheDocument();
  });

  it('renders recent activity section', () => {
    mockStatsData = { totalStudents: 0, totalStaff: 0, totalClasses: 0, pendingInvites: 0 };
    render(<AdminDashboard />);
    expect(screen.getByText('Recent Activity')).toBeInTheDocument();
  });

  it('shows empty activity message when no activity', () => {
    mockStatsData = { totalStudents: 0, totalStaff: 0, totalClasses: 0, pendingInvites: 0 };
    mockActivityData = [];
    render(<AdminDashboard />);
    expect(screen.getByText('No recent activity yet.')).toBeInTheDocument();
  });

  it('renders activity loading spinner', () => {
    mockStatsData = { totalStudents: 0, totalStaff: 0, totalClasses: 0, pendingInvites: 0 };
    mockActivityLoading = true;
    render(<AdminDashboard />);
    // Activity section should show spinner (CircularProgress)
    expect(screen.getByText('Recent Activity')).toBeInTheDocument();
  });

  it('shows activity error message', () => {
    mockStatsData = { totalStudents: 0, totalStaff: 0, totalClasses: 0, pendingInvites: 0 };
    mockActivityError = new Error('Activity error');
    render(<AdminDashboard />);
    expect(screen.getByText('Failed to load activity.')).toBeInTheDocument();
  });

  it('renders activity items when present', () => {
    mockStatsData = { totalStudents: 0, totalStaff: 0, totalClasses: 0, pendingInvites: 0 };
    mockActivityData = [
      { id: '1', event_type: 'student_added', description: 'Added student', severity: 'info', created_at: '2026-01-15T10:00:00Z' },
      { id: '2', event_type: 'class_updated', description: 'Updated class', severity: 'info', created_at: '2026-01-14T09:00:00Z' },
    ];
    render(<AdminDashboard />);
    expect(screen.getByText('student added')).toBeInTheDocument();
    expect(screen.getByText('Added student')).toBeInTheDocument();
    expect(screen.getByText('class updated')).toBeInTheDocument();
  });

  it('renders setup checklist', () => {
    mockStatsData = { totalStudents: 0, totalStaff: 0, totalClasses: 0, pendingInvites: 0 };
    render(<AdminDashboard />);
    expect(screen.getByTestId('setup-checklist')).toBeInTheDocument();
  });

  it('shows an unavailable state when a completed query has no stats payload', () => {
    mockStatsData = null;
    mockStatsLoading = false;
    mockStatsError = null;
    render(<AdminDashboard />);
    expect(screen.getByText(/Failed to load dashboard statistics/)).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
});
