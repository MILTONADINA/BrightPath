import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const fetchBehaviorIncidents = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/behavior', () => ({ fetchBehaviorIncidents }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/students/BehaviorRecordDialog', () => ({
  CreateBehaviorRecordDialog: (props: any) => <div data-testid="CreateBehaviorRecordDialog">{props.children || 'CreateBehaviorRecordDialog'}</div>
}));

import { BehaviorTrackingTab } from '@/components/students/BehaviorTrackingTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BehaviorTrackingTab', () => {
  it('requests all incidents unfiltered and shows zero totals for an empty response', async () => {
    fetchBehaviorIncidents.mockResolvedValueOnce([]);
    wrap(<BehaviorTrackingTab />);

    expect(await screen.findByText('Behavior Tracking')).toBeInTheDocument();
    expect(fetchBehaviorIncidents).toHaveBeenCalledWith({});
    expect(screen.getByText('Total Records').nextElementSibling).toHaveTextContent('0');
    expect(screen.getByText('Severe').nextElementSibling).toHaveTextContent('0');
  });

  it('renders canonical student and reporter identities from the response', async () => {
    fetchBehaviorIncidents.mockResolvedValueOnce([{
      id: 'incident-1', tenant_id: 't1', student_id: 'student-uuid',
      incident_type: 'misconduct', severity: 'minor', incident_date: '2026-08-22',
      description: 'Late arrival', reported_by: 'reporter-uuid', status: 'reported',
      created_at: '2026-08-22', updated_at: '2026-08-22',
      students: { id: 'student-uuid', first_name: 'Ada', last_name: 'Mensah', admission_number: 'ADM-42' },
      users: { id: 'reporter-uuid', first_name: 'Grace', last_name: 'Otieno' },
    }]);

    wrap(<BehaviorTrackingTab />);

    expect(await screen.findByText('Ada Mensah')).toBeTruthy();
    expect(screen.getByText('ADM-42')).toBeTruthy();
    expect(screen.getByText('Grace Otieno')).toBeTruthy();
    expect(screen.queryByText(/student-uu/i)).toBeNull();
  });

  it('surfaces a failed list read instead of zero summary cards', async () => {
    fetchBehaviorIncidents.mockRejectedValueOnce(new Error('offline'));

    wrap(<BehaviorTrackingTab />);

    expect(await screen.findByText('Behavior records unavailable')).toBeTruthy();
    expect(screen.queryByText('Total Records')).toBeNull();
  });
});
