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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Vice Chancellor' }, roles: [{ role: 'vc' }], hasRole: () => true, isLoading: false, user: { id: 'u1', email: 'vc@university.edu' }, tenantId: 't1' })
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

vi.mock('@/hooks/useUniversity', () => ({
  useVCStats: () => ({ data: { students: 5000, staff: 200, faculties: 6, departments: 25, programs: 40, courses: 150 }, isLoading: false }),
  useVCFaculties: () => ({ data: [], isLoading: false }),
  useVCAnnouncements: () => ({ data: [] }),
}));

vi.mock('date-fns', () => ({
  format: (_date: Date, _fmt: string) => '2026-01-01'
}));

vi.mock('@/components/university/FacultyList', () => ({
  FacultyList: () => <div data-testid="facultylist" />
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

import VCDashboard from '@/pages/university/vc/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('VCDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<VCDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders Vice Chancellor Dashboard heading', () => {
    const { getByText } = wrap(<VCDashboard />);
    expect(getByText('Vice Chancellor Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getAllByTestId } = wrap(<VCDashboard />);
    const cards = getAllByTestId('card');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<VCDashboard />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('shows no faculties empty state when no faculties', () => {
    const { getByText } = wrap(<VCDashboard />);
    expect(getByText('No faculties configured yet')).toBeTruthy();
  });

  it('shows no announcements empty state when no announcements', () => {
    const { getByText } = wrap(<VCDashboard />);
    expect(getByText('No recent announcements')).toBeTruthy();
  });
});
