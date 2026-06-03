import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, className, ...props }: any) => <div data-testid="card" className={className} {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: (props: any) => <div data-testid="skeleton" {...props} />,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, ...props }: any) => (
    <button onClick={onClick} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, ...props }: any) => <div data-testid="alert" data-variant={variant} {...props}>{children}</div>,
  AlertTitle: ({ children }: any) => <div data-testid="alert-title">{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en' },
  }),
}));

vi.mock('@/lib/i18n-error-messages', () => ({
  useTranslatedError: () => () => null,
}));

vi.mock('@/components/shared/SkeletonLoader', () => ({
  DashboardSkeletonLoader: () => <div data-testid="dashboard-skeleton-loader" />,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error, retry }: any) => (
    <div data-testid="error-state">
      <div>{error?.message}</div>
      {retry && <button onClick={retry}>Retry</button>}
    </div>
  ),
}));

import {
  BaseDashboard,
  StatCard,
  DashboardSection,
  TeacherDashboardLayout,
  AdminDashboardLayout,
} from '@/components/shared/BaseDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('BaseDashboard', () => {
  it('renders dashboard title', () => {
    wrap(<BaseDashboard title="School Overview" />);
    expect(screen.getByText('School Overview')).toBeTruthy();
  });

  it('renders dashboard description when provided', () => {
    wrap(<BaseDashboard title="Overview" description="All school data" />);
    expect(screen.getByText('All school data')).toBeTruthy();
  });

  it('shows skeleton loader when isLoading is true', () => {
    wrap(<BaseDashboard title="Dashboard" isLoading />);
    expect(screen.getByTestId('dashboard-skeleton-loader')).toBeTruthy();
  });

  it('does not show title when loading', () => {
    wrap(<BaseDashboard title="Dashboard" isLoading />);
    expect(screen.queryByText('Dashboard')).toBeNull();
  });

  it('shows error state when error is provided', () => {
    wrap(<BaseDashboard title="Dashboard" error={new Error('Failed')} />);
    expect(screen.getByTestId('error-state')).toBeTruthy();
  });

  it('calls onRetry when retry button clicked', () => {
    const onRetry = vi.fn();
    wrap(<BaseDashboard title="Dashboard" error={new Error('Oops')} onRetry={onRetry} />);
    fireEvent.click(screen.getByText('Retry'));
    expect(onRetry).toHaveBeenCalled();
  });

  it('renders stats cards when stats provided', () => {
    const stats = [
      { title: 'Total Students', value: 500 },
      { title: 'Teachers', value: 30 },
    ];
    wrap(<BaseDashboard title="Dashboard" stats={stats} />);
    expect(screen.getByText('Total Students')).toBeTruthy();
    expect(screen.getByText('Teachers')).toBeTruthy();
  });

  it('renders children content', () => {
    wrap(<BaseDashboard title="Dashboard"><div data-testid="custom-child">Custom</div></BaseDashboard>);
    expect(screen.getByTestId('custom-child')).toBeTruthy();
  });

  it('renders sections when provided', () => {
    const sections = [{ title: 'Section A', children: <div>Section A Content</div> }];
    wrap(<BaseDashboard title="Dashboard" sections={sections} />);
    expect(screen.getByText('Section A')).toBeTruthy();
  });

  it('does not render stats section when stats empty', () => {
    wrap(<BaseDashboard title="Dashboard" stats={[]} />);
    // No stat cards rendered for empty stats array
    expect(screen.queryByTestId('card-title')).toBeNull();
  });
});

describe('StatCard', () => {
  it('renders title and value', () => {
    wrap(<StatCard title="Students" value={250} />);
    expect(screen.getByText('Students')).toBeTruthy();
    expect(screen.getByText('250')).toBeTruthy();
  });

  it('renders description when provided', () => {
    wrap(<StatCard title="Students" value={250} description="+5% this month" />);
    expect(screen.getByText('+5% this month')).toBeTruthy();
  });

  it('renders up trend', () => {
    wrap(<StatCard title="Students" value={100} trend={{ value: 10, direction: 'up' }} />);
    expect(screen.getByText('↑')).toBeTruthy();
    expect(screen.getByText('10%')).toBeTruthy();
  });

  it('renders down trend', () => {
    wrap(<StatCard title="Students" value={100} trend={{ value: 5, direction: 'down' }} />);
    expect(screen.getByText('↓')).toBeTruthy();
  });

  it('renders trend with label', () => {
    wrap(<StatCard title="Students" value={100} trend={{ value: 8, direction: 'up', label: 'vs last month' }} />);
    expect(screen.getByText(/vs last month/)).toBeTruthy();
  });
});

describe('DashboardSection', () => {
  it('renders children', () => {
    wrap(<DashboardSection><span>Content</span></DashboardSection>);
    expect(screen.getByText('Content')).toBeTruthy();
  });

  it('renders title when provided', () => {
    wrap(<DashboardSection title="My Section"><span>x</span></DashboardSection>);
    expect(screen.getByText('My Section')).toBeTruthy();
  });

  it('renders action element', () => {
    wrap(<DashboardSection action={<button>Add</button>}><span>x</span></DashboardSection>);
    expect(screen.getByText('Add')).toBeTruthy();
  });
});

describe('TeacherDashboardLayout', () => {
  it('renders Teacher Dashboard title', () => {
    wrap(<TeacherDashboardLayout><div>child</div></TeacherDashboardLayout>);
    expect(screen.getByText('Teacher Dashboard')).toBeTruthy();
  });
});

describe('AdminDashboardLayout', () => {
  it('renders Admin Dashboard title', () => {
    wrap(<AdminDashboardLayout><div>child</div></AdminDashboardLayout>);
    expect(screen.getByText('Admin Dashboard')).toBeTruthy();
  });
});
