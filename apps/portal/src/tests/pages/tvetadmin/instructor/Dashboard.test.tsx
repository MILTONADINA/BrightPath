import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const unitsData: any[] = [];
const navigateMock = vi.fn();
const readState = vi.hoisted(() => ({
  unitsError: null as unknown,
  assessmentsError: null as unknown,
  logbooksError: null as unknown,
  traineesError: null as unknown,
  refetchUnits: vi.fn(),
  refetchAssessments: vi.fn(),
  refetchLogbooks: vi.fn(),
  refetchTrainees: vi.fn(),
}));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'instructor' }], hasRole: () => true, isLoading: false, user: { id: 'u1', email: 'instructor@school.edu' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

vi.mock('@/hooks/useTvet', () => ({
  useTVETInstructorUnits: () => ({ data: unitsData, isLoading: false, error: readState.unitsError, refetch: readState.refetchUnits }),
  useTVETPendingAssessments: () => ({ data: 0, error: readState.assessmentsError, refetch: readState.refetchAssessments }),
  useInstructorPendingLogbooks: () => ({ data: 0, error: readState.logbooksError, refetch: readState.refetchLogbooks }),
  useInstructorTraineeCount: () => ({ data: 0, error: readState.traineesError, refetch: readState.refetchTrainees }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => (
    <button data-testid="error-state" data-retryable={typeof retry === 'function'}>error-state</button>
  ),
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

import InstructorDashboard from '@/pages/tvetadmin/instructor/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('InstructorDashboard', () => {
  beforeEach(() => {
    readState.unitsError = null;
    readState.assessmentsError = null;
    readState.logbooksError = null;
    readState.traineesError = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<InstructorDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders Instructor Dashboard heading', () => {
    const { getByText } = wrap(<InstructorDashboard />);
    expect(getByText('Instructor Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getAllByTestId } = wrap(<InstructorDashboard />);
    const cards = getAllByTestId('card');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<InstructorDashboard />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('shows empty state when no units assigned', () => {
    const { getByText } = wrap(<InstructorDashboard />);
    expect(getByText('No Units Assigned')).toBeTruthy();
  });

  it('navigates to assessments when "Assess Trainee" is clicked', () => {
    navigateMock.mockClear();
    const { getByText } = wrap(<InstructorDashboard />);
    fireEvent.click(getByText('Assess Trainee').closest('button')!);
    expect(navigateMock).toHaveBeenCalledWith('/tvet/assessments');
  });

  it('disables the not-yet-implemented "Workshop Schedule" header action', () => {
    const { getAllByText } = wrap(<InstructorDashboard />);
    const btn = getAllByText('Workshop Schedule')
      .map((el) => el.closest('button'))
      .find((el): el is HTMLButtonElement => el !== null)!;
    expect(btn).toBeDisabled();
  });

  it('wires the assessments-tab filter buttons to the assessments page', () => {
    navigateMock.mockClear();
    const { getByText } = wrap(<InstructorDashboard />);
    fireEvent.click(getByText('Completed').closest('button')!);
    fireEvent.click(getByText('Failed').closest('button')!);
    expect(navigateMock).toHaveBeenCalledTimes(2);
    expect(navigateMock).toHaveBeenCalledWith('/tvet/assessments');
  });

  it('renders flat competency_units fields (unit_title/unit_code/description) and a Core badge', () => {
    unitsData.length = 0;
    unitsData.push({
      id: 'unit-1',
      unit_title: 'Basic Welding',
      unit_code: 'WLD-101',
      description: 'Introduction to arc welding fundamentals',
      is_core: true,
    });
    try {
      const { getByText } = wrap(<InstructorDashboard />);
      expect(getByText('Basic Welding')).toBeTruthy();
      expect(getByText('WLD-101')).toBeTruthy();
      expect(getByText('Introduction to arc welding fundamentals...')).toBeTruthy();
      expect(getByText('Core')).toBeTruthy();
    } finally {
      unitsData.length = 0;
    }
  });

  it('omits the Core badge when is_core is false', () => {
    unitsData.length = 0;
    unitsData.push({
      id: 'unit-2',
      unit_title: 'Optional Module',
      unit_code: 'OPT-200',
      description: 'Elective content',
      is_core: false,
    });
    try {
      const { queryByText } = wrap(<InstructorDashboard />);
      expect(queryByText('Optional Module')).toBeTruthy();
      expect(queryByText('Core')).toBeNull();
    } finally {
      unitsData.length = 0;
    }
  });

  it.each([
    ['unitsError', 'units'],
    ['assessmentsError', 'pending assessments'],
    ['logbooksError', 'pending logbooks'],
    ['traineesError', 'trainee count'],
  ] as const)('renders a retryable error when %s fails', (field, _label) => {
    readState[field] = new Error(`${field} unavailable`);
    const { getByTestId, queryByText } = wrap(<InstructorDashboard />);
    expect(getByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByText('My Units')).toBeNull();
  });
});
