import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Chair' }, roles: [{ role: 'dept-chair' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' })
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

vi.mock('@/hooks/useUniversity', () => ({
  useDeptChairStats: () => ({ data: { courses: 8, sections: 12, staff: 5, enrollments: 200 }, isLoading: false }),
  useDeptCourses: () => ({ data: [] }),
  useDeptStaff: () => ({ data: [] }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: [{ id: 'ay-current', is_current: true }], isLoading: false }),
}));

vi.mock('@/lib/api/university', () => ({
  assignInstructorToSection: vi.fn().mockResolvedValue({}),
  createCourseSection: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() })
}));

vi.mock('@/pages/university/department-chair/CourseOverviewTab', () => ({
  CourseOverviewTab: (props: any) => <div data-testid="courseoverviewtab" />
}));

// Capture the onAssign callback wired into the Staff Allocation tab so we can
// prove the (formerly dead) assignInstructorToSection mutation is invoked.
vi.mock('@/pages/university/department-chair/StaffAllocationTab', () => ({
  StaffAllocationTab: ({ onAssign }: any) => (
    <button data-testid="staffallocationtab" onClick={() => onAssign('sec-1', 'lect-1')}>
      assign
    </button>
  )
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

vi.mock('@/components/ui/progress', () => ({
  Progress: (props: any) => <div data-testid="progress" {...props} />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: (props: any) => <span data-testid="selectvalue" {...props} />
}));

import DepartmentChairDashboard from '@/pages/university/department-chair/Dashboard';
import { assignInstructorToSection } from '@/lib/api/university';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DepartmentChairDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<DepartmentChairDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders Department Chair Dashboard heading', () => {
    const { getByText } = wrap(<DepartmentChairDashboard />);
    expect(getByText('Department Chair Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getAllByTestId } = wrap(<DepartmentChairDashboard />);
    const cards = getAllByTestId('card');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<DepartmentChairDashboard />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('renders CourseOverviewTab', () => {
    const { getByTestId } = wrap(<DepartmentChairDashboard />);
    expect(getByTestId('courseoverviewtab')).toBeTruthy();
  });

  it('wires StaffAllocationTab onAssign to the instructor-assignment mutation', async () => {
    const { getByTestId } = wrap(<DepartmentChairDashboard />);
    fireEvent.click(getByTestId('staffallocationtab'));
    await waitFor(() =>
      expect(assignInstructorToSection).toHaveBeenCalledWith('sec-1', 'lect-1'),
    );
  });

  it('invalidates the real dept-chair query keys after a successful assignment', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
    const { getByTestId } = render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <DepartmentChairDashboard />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(getByTestId('staffallocationtab'));
    await waitFor(() =>
      expect(assignInstructorToSection).toHaveBeenCalledWith('sec-1', 'lect-1'),
    );
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['dept-chair-courses'] });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['dept-chair-stats'] });
    });
    // The stale/non-existent key must never be used again.
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: ['dept-courses'] });
  });
});
