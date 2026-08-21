import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/activities/CreateActivityDialog', () => ({
  CreateActivityDialog: ({ children, ...props }: any) => <div data-testid="createactivitydialog" {...props}>{children}</div>
}));

vi.mock('@/components/activities/EnrollStudentDialog', () => ({
  EnrollStudentDialog: ({ children, ...props }: any) => <div data-testid="enrollstudentdialog" {...props}>{children}</div>
}));

/**
 * The stats tiles are computed from what `useActivities` returns, so the hook
 * is stubbed with the shape the NestJS endpoint actually sends —
 * `_count.activity_participation` (activities-core.service.ts), NOT the
 * Supabase `participants(count)` array the page used to read.
 */
const activities = vi.hoisted(() => ({ rows: null as unknown }));

vi.mock('@/hooks/useActivities', () => ({
  useActivities: () => ({ data: activities.rows, isLoading: false }),
  useActivityParticipation: () => ({ data: [], isLoading: false }),
  useDeleteActivity: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUnenrollFromActivity: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/pages/admin/ActivitiesTable', () => ({
  ActivitiesTable: (props: any) => <div data-testid="ActivitiesTable">{props.children || 'ActivitiesTable'}</div>,
  ParticipantsPanel: (props: any) => <div data-testid="ParticipantsPanel">{props.children || 'ParticipantsPanel'}</div>
}));

import ActivitiesManagementPage from '@/pages/admin/ActivitiesManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const tile = (label: string) =>
  screen.getByText(label).closest('[data-testid="card"]') as HTMLElement;

beforeEach(() => {
  activities.rows = null;
});

describe('ActivitiesManagementPage', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ActivitiesManagementPage />);
    expect(container).toBeTruthy();
  });

  /**
   * `a.participants?.[0]?.count` is a Supabase `select('participants(count)')`
   * shape. The backend has never sent it — `Activity` has no `participants`
   * member at all — so the optional chain was undefined on every row and this
   * tile read 0 for every school, however many students were enrolled.
   */
  it('REGRESSION: totals the participation count the SERVER sends', () => {
    activities.rows = [
      { id: 'a', activity_name: 'Chess', activity_type: 'club', status: 'active', _count: { activity_participation: 12, activity_sessions: 3 } },
      { id: 'b', activity_name: 'Rugby', activity_type: 'sports', status: 'active', _count: { activity_participation: 30, activity_sessions: 5 } },
    ];
    wrap(<ActivitiesManagementPage />);
    expect(within(tile('Total Participants')).getByText('42')).toBeTruthy();
    expect(within(tile('Total Activities')).getByText('2')).toBeTruthy();
    expect(within(tile('Sports')).getByText('1')).toBeTruthy();
    expect(within(tile('Clubs')).getByText('1')).toBeTruthy();
  });

  it('reads 0 only when the rows really carry no participation', () => {
    activities.rows = [
      { id: 'a', activity_name: 'Chess', activity_type: 'club', status: 'active', _count: { activity_participation: 0, activity_sessions: 0 } },
    ];
    wrap(<ActivitiesManagementPage />);
    expect(within(tile('Total Participants')).getByText('0')).toBeTruthy();
  });

  it('survives a row with no _count at all', () => {
    activities.rows = [{ id: 'a', activity_name: 'Chess', activity_type: 'club', status: 'active' }];
    wrap(<ActivitiesManagementPage />);
    expect(within(tile('Total Participants')).getByText('0')).toBeTruthy();
  });
});
