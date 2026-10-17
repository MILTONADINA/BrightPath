import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Registrar' }, roles: [{ role: 'registrar' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

const mockState = vi.hoisted(() => ({ recentStudents: [] as any[], error: null as Error | null }));
const registrarQuery = (data: unknown) => ({ data, isLoading: false, error: mockState.error, refetch: vi.fn() });

vi.mock('@/hooks/useUniversity', () => ({
  useRegistrarStats: () => registrarQuery({ totalStudents: 1500, activeEnrollments: 1200, pendingApplications: null, transcriptRequests: 10 }),
  useRecentStudents: () => registrarQuery(mockState.recentStudents),
  useTranscriptRequests: () => registrarQuery([]),
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ title }: any) => <div>{title}</div> }));

vi.mock('date-fns', () => ({
  format: (_date: Date, _fmt: string) => '2026-01-01'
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

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

import RegistrarDashboard from '@/pages/university/registrar/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('RegistrarDashboard', () => {
  beforeEach(() => { mockState.error = null; });
  afterEach(() => { mockState.recentStudents = []; });

  it('renders without crashing', () => {
    const { container } = wrap(<RegistrarDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders any failed dependency instead of zero cards and empty-list copy', () => {
    mockState.error = new Error('registrar API offline');
    wrap(<RegistrarDashboard />);
    expect(screen.getByText('Failed to load registrar dashboard')).toBeTruthy();
    expect(screen.queryByText('Registrar Dashboard')).toBeNull();
    expect(screen.queryByText('No students found')).toBeNull();
  });

  it('renders Registrar Dashboard heading', () => {
    const { getByText } = wrap(<RegistrarDashboard />);
    expect(getByText('Registrar Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getAllByTestId } = wrap(<RegistrarDashboard />);
    const cards = getAllByTestId('card');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('renders inbound admissions as unavailable when the domain has no source', () => {
    wrap(<RegistrarDashboard />);
    const pendingCard = screen.getByText('Pending Admissions').closest(
      '[data-testid="card"]',
    );
    expect(pendingCard).toHaveTextContent('Unavailable');
    expect(pendingCard).not.toHaveTextContent(/^0$/);
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<RegistrarDashboard />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('shows no students empty state when no recent students', () => {
    const { getByText } = wrap(<RegistrarDashboard />);
    expect(getByText('No students found')).toBeTruthy();
  });

  it('shows no transcript requests empty state', () => {
    const { getByText } = wrap(<RegistrarDashboard />);
    expect(getByText('No pending transcript requests')).toBeTruthy();
  });

  it('recent-students table renders real columns and omits the always-blank Email column', () => {
    // The backend recent-students payload has no student email (students have no
    // email column), so the former Email column always rendered blank and was removed.
    mockState.recentStudents = [
      { id: 's1', first_name: 'Ada', last_name: 'Obi', admission_number: 'ADM-001', status: 'active', created_at: '2026-01-01' },
    ];
    const { getByText, queryByText } = wrap(<RegistrarDashboard />);
    expect(getByText('Ada Obi')).toBeTruthy();
    expect(getByText('ADM-001')).toBeTruthy();
    // No "Email" table header remains.
    expect(queryByText('Email')).toBeNull();
  });

  // #35: `searchTerm` occurred exactly twice in the whole file — the useState and
  // the Input's value — so the box was operable and did nothing. Neighbouring
  // unwired controls are all `disabled` + "coming soon", so this was an omission.
  it('filters the recent-students list by the typed search term', () => {
    mockState.recentStudents = [
      { id: 's1', first_name: 'Ada', last_name: 'Obi', admission_number: 'ADM-001', status: 'active', created_at: '2026-01-01' },
      { id: 's2', first_name: 'Kwame', last_name: 'Mensah', admission_number: 'ADM-002', status: 'active', created_at: '2026-01-01' },
    ];
    const { getByPlaceholderText, getByText, queryByText } = wrap(<RegistrarDashboard />);
    expect(getByText('Ada Obi')).toBeTruthy();
    expect(getByText('Kwame Mensah')).toBeTruthy();

    fireEvent.change(getByPlaceholderText('Search by name or admission number...'), {
      target: { value: 'kwame' },
    });

    expect(queryByText('Ada Obi')).toBeNull();
    expect(getByText('Kwame Mensah')).toBeTruthy();
  });

  it('matches on admission number as the placeholder promises', () => {
    mockState.recentStudents = [
      { id: 's1', first_name: 'Ada', last_name: 'Obi', admission_number: 'ADM-001', status: 'active', created_at: '2026-01-01' },
      { id: 's2', first_name: 'Kwame', last_name: 'Mensah', admission_number: 'ADM-002', status: 'active', created_at: '2026-01-01' },
    ];
    const { getByPlaceholderText, getByText, queryByText } = wrap(<RegistrarDashboard />);
    fireEvent.change(getByPlaceholderText('Search by name or admission number...'), {
      target: { value: 'ADM-001' },
    });
    expect(getByText('Ada Obi')).toBeTruthy();
    expect(queryByText('Kwame Mensah')).toBeNull();
  });

  it('says a search MISSED rather than reusing the empty-roster copy', () => {
    mockState.recentStudents = [
      { id: 's1', first_name: 'Ada', last_name: 'Obi', admission_number: 'ADM-001', status: 'active', created_at: '2026-01-01' },
    ];
    const { getByPlaceholderText, getByText, queryByText } = wrap(<RegistrarDashboard />);
    fireEvent.change(getByPlaceholderText('Search by name or admission number...'), {
      target: { value: 'zzz-nobody' },
    });
    expect(getByText('No student matches "zzz-nobody"')).toBeTruthy();
    // "No students found" would let a miss be read as "not enrolled".
    expect(queryByText('No students found')).toBeNull();
    expect(getByText('Students matching "zzz-nobody"')).toBeTruthy();
  });

  it('marks not-yet-wired action buttons as disabled with a coming-soon title (no silent no-op clicks)', () => {
    const { getByText } = wrap(<RegistrarDashboard />);
    // Each of these controls has no handler yet; they must be honestly inert.
    const inertLabels = [
      'Export Records',
      'New Admission',
      'Advanced Search',
      'New Application',
      'Pending Review',
      'Admission Letters',
      'Clearance Status',
      'Ceremony Schedule',
      'Graduand List',
    ];
    for (const label of inertLabels) {
      const btn = getByText(label).closest('button');
      expect(btn).toBeTruthy();
      expect(btn).toBeDisabled();
      expect(btn?.getAttribute('title')?.toLowerCase()).toContain('coming soon');
      expect(btn?.getAttribute('aria-label')?.toLowerCase()).toContain('coming soon');
    }
  });
});
