import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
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
vi.mock('date-fns', async () => { const actual = await vi.importActual('date-fns'); return { ...actual }; });

const INCIDENT = {
  id: 'inc-1',
  student_id: 'stu-1',
  incident_date: '2024-03-01',
  category: 'Bullying',
  severity: 'major',
  description: 'Pushed another student',
  location: 'Hallway',
  witnesses: 'Teacher A',
  status: 'reported',
  students: { first_name: 'Ada', last_name: 'Obi' },
};

vi.mock('@/hooks/useDisciplinary', () => ({
  useIncidents: () => ({ data: [INCIDENT], isLoading: false }),
  useCreateIncident: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateIncident: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useHearings: () => ({ data: [] }),
  useSanctions: () => ({ data: [] }),
  useDisciplinaryStats: () => ({ data: null, isLoading: false }),
}));
vi.mock('@/hooks/useStudents', () => ({ useStudents: () => ({ data: [] }) }));

vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: ({ children, ...p }: any) => <div data-testid="pageheader" {...p}>{children}</div> }));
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

vi.mock('@/pages/admin/disciplinary/DisciplinaryStats', () => ({ DisciplinaryStats: () => <div data-testid="disciplinarystats" /> }));
vi.mock('@/pages/admin/disciplinary/IncidentTable', () => ({
  IncidentTable: ({ onViewClick }: { onViewClick: (id: string) => void }) => (
    <button data-testid="view-incident" onClick={() => onViewClick('inc-1')}>view</button>
  ),
}));
vi.mock('@/pages/admin/disciplinary/IncidentForm', () => ({ IncidentForm: () => <div data-testid="incidentform" /> }));
vi.mock('@/pages/admin/disciplinary/IncidentViewDialog', () => ({
  IncidentViewDialog: ({ open, incident }: { open: boolean; incident: { description?: string } | null }) =>
    open ? <div data-testid="incident-view-dialog">{incident?.description}</div> : null,
}));
vi.mock('@/pages/admin/disciplinary/disciplinaryConstants', () => ({
  getDefaultFormData: () => ({ student_id: '', incident_date: '', category: '', severity: '', description: '', location: '', witnesses: '' }),
}));

import DisciplinaryManagement from '@/pages/admin/DisciplinaryManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DisciplinaryManagement', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<DisciplinaryManagement />);
    expect(container).toBeTruthy();
  });

  it('renders tabs for incidents, hearings, sanctions', () => {
    const { getByText } = wrap(<DisciplinaryManagement />);
    expect(getByText('Incidents')).toBeTruthy();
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
});
