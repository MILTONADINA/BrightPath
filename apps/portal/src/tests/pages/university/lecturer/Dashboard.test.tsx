import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Lecturer' }, roles: [{ role: 'lecturer' }], hasRole: () => true, isLoading: false, user: { id: 'u1', email: 'lecturer@uni.edu' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

const lecturerState = vi.hoisted(() => ({
  error: null as Error | null,
  courses: [] as any[],
  stats: { myCourses: 7, totalStudents: 143, pendingGrades: 11, upcomingClasses: 9 },
}));
vi.mock('@/hooks/useUniversity', () => ({
  useLecturerCourses: () => ({ data: lecturerState.courses, isLoading: false, error: lecturerState.error, refetch: vi.fn() }),
  useLecturerStats: () => ({ data: lecturerState.stats, isLoading: false, error: lecturerState.error, refetch: vi.fn() }),
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ title }: any) => <div>{title}</div> }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: (props: any) => <div data-testid="progress" {...props} />
}));

import LecturerDashboard from '@/pages/university/lecturer/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('LecturerDashboard', () => {
  beforeEach(() => { lecturerState.error = null; lecturerState.courses = []; });

  it('renders without crashing', () => {
    const { container } = wrap(<LecturerDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders a course-query failure instead of authoritative zero cards', () => {
    lecturerState.error = new Error('lecturer courses offline');
    wrap(<LecturerDashboard />);
    expect(screen.getByText('Failed to load lecturer dashboard')).toBeTruthy();
    expect(screen.queryByText('Lecturer Dashboard')).toBeNull();
    expect(screen.queryByText('No Courses Assigned')).toBeNull();
  });

  it('renders Lecturer Dashboard heading', () => {
    const { getByText } = wrap(<LecturerDashboard />);
    expect(getByText('Lecturer Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getAllByTestId } = wrap(<LecturerDashboard />);
    const cards = getAllByTestId('card');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('renders measured lecturer aggregates instead of fabricated zero tiles (INV-TRUTH-002)', () => {
    wrap(<LecturerDashboard />);
    expect(screen.getAllByText('My Courses')[0].parentElement?.parentElement).toHaveTextContent('7');
    expect(screen.getByText('Total Students').parentElement?.parentElement).toHaveTextContent('143');
    expect(screen.getByText('Pending Grades').parentElement?.parentElement).toHaveTextContent('11');
    // The backend's similarly named value is K-12/unscoped, so it must not be
    // surfaced as a university lecturer measurement.
    expect(screen.queryByText('Scheduled Classes')).toBeNull();
    expect(screen.queryByText("Today's Classes")).toBeNull();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<LecturerDashboard />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('shows no courses assigned when no courses', () => {
    const { getByText } = wrap(<LecturerDashboard />);
    expect(getByText('No Courses Assigned')).toBeTruthy();
  });
});
