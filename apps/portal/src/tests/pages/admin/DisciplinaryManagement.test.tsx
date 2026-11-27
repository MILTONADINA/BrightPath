import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));
vi.mock('date-fns', async () => { const actual = await vi.importActual('date-fns'); return { ...actual }; });

const INCIDENT = {
  id: 'inc-1',
  student_id: 'stu-1',
  incident_date: '2024-03-01',
  // Backend exposes `incident_type` (no `category`); the page must backfill it.
  incident_type: 'Bullying',
  severity: 'major',
  description: 'Pushed another student',
  location: 'Hallway',
  witnesses: 'Teacher A',
  status: 'reported',
  students: { first_name: 'Ada', last_name: 'Obi' },
};

// disciplinary_hearings has no student_id/status columns: the student comes from
// the joined incident and status is derived from decision/is_final.
const HEARING = {
  id: 'hear-1',
  hearing_date: '2024-04-01T10:00:00Z',
  decision: 'pending',
  is_final: false,
  behavior_incidents: { id: 'inc-1', student_id: 'stu-1', students: { first_name: 'Kwame', last_name: 'Mensah' } },
};

const statsQuery = vi.hoisted(() => ({
  current: { data: null as any, isLoading: false, error: null as Error | null, refetch: vi.fn() },
}));
const disciplineReads = vi.hoisted(() => ({
  incidents: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
  hearings: { data: [] as any[], error: null as Error | null, refetch: vi.fn() },
  sanctions: { data: [] as any[], error: null as Error | null, refetch: vi.fn() },
}));

vi.mock('@/hooks/useDisciplinary', () => ({
  useIncidents: () => disciplineReads.incidents,
  useCreateIncident: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateIncident: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useHearings: () => disciplineReads.hearings,
  useSanctions: () => disciplineReads.sanctions,
  useDisciplinaryStats: () => statsQuery.current,
}));
vi.mock('@/hooks/useStudents', () => ({ useStudents: () => ({ data: [], error: null, refetch: vi.fn() }) }));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, actions, ...p }: any) => <div data-testid="pageheader" {...p}>{children}{actions}</div>,
}));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="cardcontent" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="cardheader" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="cardtitle" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="carddescription" {...p}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...p }: any) => <span data-testid="badge" {...p}>{children}</span> }));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...p }: any) => <div data-testid="table" {...p}>{children}</div>,
  TableBody: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  TableCell: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  TableHead: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  TableHeader: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  TableRow: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...p }: any) => <div data-testid="tabs" {...p}>{children}</div>,
  TabsContent: ({ children, ...p }: any) => <div data-testid="tabscontent" {...p}>{children}</div>,
  TabsList: ({ children, ...p }: any) => <div data-testid="tabslist" {...p}>{children}</div>,
  TabsTrigger: ({ children, ...p }: any) => <button data-testid="tabstrigger" {...p}>{children}</button>,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry?: () => void }) => <div data-testid="stats-error">{title}{retry && <button onClick={retry}>Retry</button>}</div>,
}));
vi.mock('@/pages/admin/disciplinary/IncidentTable', () => ({
  IncidentTable: ({ onViewClick }: { onViewClick: (id: string) => void }) => (
    <button data-testid="view-incident" onClick={() => onViewClick('inc-1')}>view</button>
  ),
}));
vi.mock('@/pages/admin/disciplinary/IncidentForm', () => ({
  IncidentForm: ({ formData }: any) => <div data-testid="incidentform" data-incident-date={formData.incident_date} />,
}));
vi.mock('@/pages/admin/disciplinary/IncidentViewDialog', () => ({
  IncidentViewDialog: ({ open, incident }: { open: boolean; incident: { description?: string; category?: string } | null }) =>
    open ? (
      <div data-testid="incident-view-dialog">
        <span>{incident?.description}</span>
        <span data-testid="view-category">{incident?.category}</span>
      </div>
    ) : null,
}));
vi.mock('@/pages/admin/disciplinary/disciplinaryConstants', () => ({
  getDefaultFormData: (incidentDate = '') => ({ student_id: '', incident_date: incidentDate, category: '', severity: '', description: '', location: '', witnesses: '' }),
}));

import DisciplinaryManagement from '@/pages/admin/DisciplinaryManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DisciplinaryManagement', () => {
  beforeEach(() => {
    statsQuery.current = { data: null, isLoading: false, error: null, refetch: vi.fn() };
    disciplineReads.incidents = { data: [INCIDENT], isLoading: false, error: null, refetch: vi.fn() };
    disciplineReads.hearings = { data: [HEARING], error: null, refetch: vi.fn() };
    disciplineReads.sanctions = { data: [], error: null, refetch: vi.fn() };
  });
  afterEach(() => vi.useRealTimers());

  it('renders without crashing', () => {
    const { container } = wrap(<DisciplinaryManagement />);
    expect(container).toBeTruthy();
  });

  it('renders tabs for incidents, hearings, sanctions', () => {
    const { getByText } = wrap(<DisciplinaryManagement />);
    expect(getByText('Incidents')).toBeTruthy();
  });

  it('passes a stats rejection into the visible error state instead of zero cards', () => {
    statsQuery.current = { data: undefined, isLoading: false, error: new Error('stats outage'), refetch: vi.fn() };
    const { getByTestId, queryByText } = wrap(<DisciplinaryManagement />);
    expect(getByTestId('stats-error')).toHaveTextContent('Disciplinary data unavailable');
    expect(queryByText('Total Incidents')).toBeNull();
  });

  it.each(['incidents', 'hearings', 'sanctions'] as const)('renders and retries a %s read rejection before empty tabs', (key) => {
    disciplineReads[key].data = [];
    disciplineReads[key].error = new Error(`${key} outage`);
    wrap(<DisciplinaryManagement />);
    expect(screen.getByTestId('stats-error')).toHaveTextContent('Disciplinary data unavailable');
    expect(screen.queryByTestId('tabs')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(disciplineReads[key].refetch).toHaveBeenCalledTimes(1);
  });

  it('seeds behavior_incidents.incident_date from the tenant day (INV-TIME-001)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    const { getByText, getByTestId } = wrap(<DisciplinaryManagement />);
    fireEvent.click(getByText('Report Incident'));
    expect(getByTestId('incidentform')).toHaveAttribute('data-incident-date', '2026-08-22');
  });

  // Regression for R8-07: clicking "view" on an incident used to call a
  // mis-destructured useState value (`setViewingIncidentId`), throwing
  // "setViewingIncidentId is not a function" and opening nothing. It must now
  // open the read-only IncidentViewDialog for the selected incident.
  it('opens the incident view dialog on view-click without crashing', () => {
    const { getByTestId, queryByTestId } = wrap(<DisciplinaryManagement />);

    expect(queryByTestId('incident-view-dialog')).toBeNull();

    expect(() => fireEvent.click(getByTestId('view-incident'))).not.toThrow();

    const dialog = getByTestId('incident-view-dialog');
    expect(dialog).toBeTruthy();
    expect(dialog.textContent).toContain('Pushed another student');
  });

  // Regression: the Hearings table read hearing.student_id / hearing.status,
  // neither of which exists on disciplinary_hearings, so both columns rendered
  // blank. The student now comes from the joined incident and the status is
  // derived from decision/is_final.
  it('renders hearing rows with the joined student name and a derived status', () => {
    const { getByText } = wrap(<DisciplinaryManagement />);
    expect(getByText('Kwame Mensah')).toBeTruthy();
    // decision 'pending' + not final -> 'Scheduled'
    expect(getByText('Scheduled')).toBeTruthy();
  });

  // Regression for the incident_type/category mismatch: the backend returns
  // incident_type (no category), so the page must backfill category — otherwise
  // the view/edit dialogs are blank and searching crashes on category.toLowerCase.
  it('backfills incident category from incident_type', () => {
    const { getByTestId } = wrap(<DisciplinaryManagement />);
    fireEvent.click(getByTestId('view-incident'));
    expect(getByTestId('view-category').textContent).toBe('Bullying');
  });
});
