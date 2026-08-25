import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const auth = vi.hoisted(() => ({ hasAnyRole: vi.fn(() => true) }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, hasAnyRole: auth.hasAnyRole, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

const mockUnits = vi.hoisted(() => ({ current: [] as any[] }));

vi.mock('@/hooks/useTvet', () => ({
  useTVETHODStats: () => ({ data: { units: 5, instructors: 3, trainees: 20, completedAssessments: 10 }, isLoading: false }),
  useTVETCompetencyUnits: () => ({ data: mockUnits.current, isLoading: false }),
  useTVETInstructorWorkload: () => ({ data: {} }),
  useTVETCompetencyPassRates: () => ({ data: {} }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() })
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

import HODTVETDashboard from '@/pages/tvetadmin/hod/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('HODTVETDashboard', () => {
  beforeEach(() => auth.hasAnyRole.mockClear());

  it('renders without crashing', () => {
    const { container } = wrap(<HODTVETDashboard />);
    expect(container).toBeTruthy();
  });

  it('enables aggregate reads for every mounted canonical owner', () => {
    wrap(<HODTVETDashboard />);
    expect(auth.hasAnyRole).toHaveBeenCalledWith([
      'admin',
      'principal',
      'hod',
      'tvet_principal',
      'hod_tvet',
      'tvet_deputy',
    ]);
  });

  it('renders HOD TVET Dashboard heading', () => {
    const { getByText } = wrap(<HODTVETDashboard />);
    expect(getByText('HOD TVET Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getAllByTestId } = wrap(<HODTVETDashboard />);
    const cards = getAllByTestId('card');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<HODTVETDashboard />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('renders competency units using the real backend field shape (unit_title/unit_code/total_hours/instructor_count)', () => {
    mockUnits.current = [
      {
        id: 'cu1',
        tenant_id: 't1',
        program_id: 'p1',
        unit_code: 'WLD-101',
        unit_title: 'Welding Fundamentals',
        description: 'Introduction to arc and gas welding techniques.',
        theory_hours: 40,
        practical_hours: 80,
        total_hours: 120,
        level: 4,
        is_core: true,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
        instructor_count: 2,
      },
    ];
    const { getByText, queryByText } = wrap(<HODTVETDashboard />);
    // Real snake_case fields from GET /tvet/competency-units are rendered.
    expect(getByText('Welding Fundamentals')).toBeTruthy();
    expect(getByText(/WLD-101/)).toBeTruthy();
    expect(getByText(/120 hours/)).toBeTruthy();
    // Instructor badge derives from the real backend field, not the phantom relation.
    expect(getByText('2 instructors')).toBeTruthy();
    // The pre-fix code showed a hardcoded "0 instructors" from a field the API never returns.
    expect(queryByText('0 instructors')).toBeNull();
    mockUnits.current = [];
  });

  it('omits the instructor badge when the backend returns no instructor_count', () => {
    mockUnits.current = [
      {
        id: 'cu2',
        tenant_id: 't1',
        program_id: 'p1',
        unit_code: 'ELC-201',
        unit_title: 'Electrical Installation',
        description: 'Wiring and circuit protection.',
        theory_hours: 30,
        practical_hours: 60,
        total_hours: 90,
        level: 5,
        is_core: false,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      },
    ];
    const { getByText, queryByText } = wrap(<HODTVETDashboard />);
    expect(getByText('Electrical Installation')).toBeTruthy();
    expect(queryByText(/instructors$/)).toBeNull();
    mockUnits.current = [];
  });

  it('does not render fully-enabled handler-less buttons: unfinished actions are disabled coming-soon, Trade Reports is wired', () => {
    const { getByText, getAllByText } = wrap(<HODTVETDashboard />);
    // Unfinished controls must be disabled with a coming-soon affordance.
    for (const label of ['Assign Instructor', 'Competency Report', 'Instructor Summary', 'Progress Analysis']) {
      const btn = getByText(label).closest('button');
      expect(btn).toBeTruthy();
      expect((btn as HTMLButtonElement).disabled).toBe(true);
      expect((btn as HTMLButtonElement).getAttribute('aria-label')).toContain('coming soon');
    }
    // Trade Reports is a real action (jumps to the Reports tab), so it stays enabled.
    // "Trade Reports" text also appears as the Reports-tab card title, so target the button.
    const tradeReports = getAllByText('Trade Reports')
      .map((el) => el.closest('button'))
      .find((b): b is HTMLButtonElement => b !== null);
    expect(tradeReports).toBeTruthy();
    expect((tradeReports as HTMLButtonElement).disabled).toBe(false);
  });
});
