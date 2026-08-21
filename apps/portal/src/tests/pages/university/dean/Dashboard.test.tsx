import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Dean' }, roles: [{ role: 'dean' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

const deanState = vi.hoisted(() => ({
  stats: {
    departments: 4,
    courses: 20,
    students: 500,
    lecturers: 30,
    programs: 11,
    scopeLabel: 'Faculty of Agriculture' as string | null,
  },
}));

vi.mock('@/hooks/useUniversity', () => ({
  useDeanStats: () => ({ data: deanState.stats, isLoading: false }),
  useDeanDepartments: () => ({ data: [] }),
  useDeanCourseSections: () => ({ data: [] }),
}));

vi.mock('@/components/courses/CoursesTable', () => ({
  CoursesTable: (props: any) => <div data-testid="coursestable">{props.searchQuery}</div>
}));

vi.mock('@/components/university/DepartmentList', () => ({
  DepartmentList: () => <div data-testid="departmentlist" />
}));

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

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children, ...props }: any) => <div data-testid="avatar" {...props}>{children}</div>,
  AvatarFallback: ({ children, ...props }: any) => <span data-testid="avatarfallback" {...props}>{children}</span>
}));

import DeanDashboard from '@/pages/university/dean/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DeanDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<DeanDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders Dean Dashboard heading', () => {
    const { getByText } = wrap(<DeanDashboard />);
    expect(getByText('Dean Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getAllByTestId } = wrap(<DeanDashboard />);
    const cards = getAllByTestId('card');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<DeanDashboard />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('shows no departments empty state when no departments', () => {
    const { getByText } = wrap(<DeanDashboard />);
    expect(getByText('No departments configured')).toBeTruthy();
  });

  // #14: "Programs" was a hard-coded literal 0 rendered next to four measured
  // figures, and the subtitle was the static string "Faculty of Science &
  // Technology overview" — so every dean but one read a stranger's faculty name
  // over their own numbers.
  it('renders the measured programs count, never a hard-coded 0', () => {
    const { getByText, getAllByTestId } = wrap(<DeanDashboard />);
    const cards = getAllByTestId('card');
    const programsCard = cards.find((card) => card.textContent?.includes('Programs'));
    expect(programsCard).toBeTruthy();
    expect(programsCard?.textContent).toContain('11');
    expect(getByText('Programs')).toBeTruthy();
  });

  it('captions the figures with the faculty the backend actually scoped them to', () => {
    const { getByText, queryByText } = wrap(<DeanDashboard />);
    expect(getByText('Faculty of Agriculture overview')).toBeTruthy();
    // The old static copy must never reappear for a dean of another faculty.
    expect(queryByText(/Faculty of Science & Technology/)).toBeNull();
  });

  it('says institution-wide instead of inventing a faculty for tenant-wide readers', () => {
    deanState.stats = { ...deanState.stats, scopeLabel: null };
    const { getByText, queryByText } = wrap(<DeanDashboard />);
    expect(getByText('Institution-wide faculty overview')).toBeTruthy();
    expect(queryByText(/Faculty of Science & Technology/)).toBeNull();
    deanState.stats = { ...deanState.stats, scopeLabel: 'Faculty of Agriculture' };
  });
});
