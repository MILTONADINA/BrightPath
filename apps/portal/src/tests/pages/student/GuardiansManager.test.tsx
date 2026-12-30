import { describe, it, expect, vi, beforeEach } from 'vitest';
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

const guardiansState = vi.hoisted(() => ({
  current: { data: [] as Array<Record<string, unknown>>, isLoading: false, error: null as Error | null },
}));
const useGuardiansMock = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useGuardians', () => ({
  useGuardians: (...args: unknown[]) => {
    useGuardiansMock(...args);
    return guardiansState.current;
  },
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message }: { title: string; message: string }) => <div data-testid="errorstate" data-title={title}>{message}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import GuardiansManager from '@/pages/student/GuardiansManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const guardians = [
  { id: 'g1', title: 'Mrs', first_name: 'Amina', last_name: 'Otieno', phone_primary: '+254700000001', email: 'amina@example.com', occupation: 'Nurse', preferred_contact_method: 'sms', sms_opt_in: true },
  { id: 'g2', first_name: 'Kwame', last_name: 'Mensah', phone_primary: '+233200000002', sms_opt_in: false },
];

describe('GuardiansManager', () => {
  beforeEach(() => {
    useGuardiansMock.mockClear();
    guardiansState.current = { data: [], isLoading: false, error: null };
  });

  it('shows only a spinner while guardians load', () => {
    guardiansState.current = { data: [], isLoading: true, error: null };
    wrap(<GuardiansManager />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Total Guardians')).not.toBeInTheDocument();
  });

  it('shows the load-failure state when the guardians query errors', () => {
    guardiansState.current = { data: [], isLoading: false, error: new Error('boom') };
    wrap(<GuardiansManager />);
    expect(screen.getByTestId('errorstate')).toHaveAttribute('data-title', 'Failed to load');
    expect(screen.getByText('Please try again or contact support.')).toBeInTheDocument();
    expect(screen.queryByTestId('table')).not.toBeInTheDocument();
  });

  it('shows the empty state and zero stats when no guardians exist', () => {
    wrap(<GuardiansManager />);
    expect(useGuardiansMock).toHaveBeenCalledWith();
    expect(screen.getByText('No guardians')).toBeInTheDocument();
    expect(screen.getByText('0 registered')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.queryByTestId('table')).not.toBeInTheDocument();
  });

  it('lists each guardian with contact details, defaults and email coverage stats', () => {
    guardiansState.current = { data: guardians, isLoading: false, error: null };
    wrap(<GuardiansManager />);
    expect(screen.getByText('2 registered')).toBeInTheDocument();
    expect(screen.getByText('Mrs. Amina Otieno')).toBeInTheDocument();
    expect(screen.getByText('+254700000001')).toBeInTheDocument();
    expect(screen.getByText('amina@example.com')).toBeInTheDocument();
    expect(screen.getByText('Kwame Mensah')).toBeInTheDocument();
    // Missing email/occupation render as "-", missing method defaults to phone.
    expect(screen.getAllByText('-')).toHaveLength(2);
    expect(screen.getByText('sms')).toBeInTheDocument();
    expect(screen.getByText('phone')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.queryByText('No guardians')).not.toBeInTheDocument();
  });
});
