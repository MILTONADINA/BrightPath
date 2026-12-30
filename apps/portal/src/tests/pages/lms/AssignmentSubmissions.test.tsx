import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const readState = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));

vi.mock('@/components/lms/assignment-model/LatenessFactsPanel', () => ({ LatenessFactsPanel: () => <div data-testid="lateness" /> }));

vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

vi.mock('@/hooks/queries/useLmsAssignmentJourney', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/hooks/queries/useLmsAssignmentJourney')>(),
  useJourneyAttempts: () => ({ data: { data: [], nextCursor: null }, isLoading: false, error: readState.error, refetch: readState.refetch }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div><span>{title}</span><button onClick={retry}>Retry</button></div>
  ),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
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

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

import AssignmentSubmissions from '@/pages/lms/AssignmentSubmissions';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AssignmentSubmissions', () => {
  beforeEach(() => {
    readState.error = null;
    readState.refetch.mockReset();
  });

  it('prompts for an assignment ID, flags an incomplete one, and keeps the attempt field and versions button disabled', () => {
    wrap(<AssignmentSubmissions />);
    expect(screen.getByText('Enter an assignment ID')).toBeInTheDocument();
    expect(screen.getByLabelText('Attempt ID (audit)')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'View attempt versions' })).toBeDisabled();
    expect(screen.queryByTestId('lateness')).toBeNull();
    fireEvent.change(screen.getByLabelText('Assignment ID'), { target: { value: '1111' } });
    expect(screen.getByText('Enter a complete assignment ID.')).toBeInTheDocument();
    expect(screen.queryByTestId('lateness')).toBeNull();
    fireEvent.change(screen.getByLabelText('Assignment ID'), { target: { value: '11111111-1111-4111-8111-111111111111' } });
    expect(screen.queryByText('Enter an assignment ID')).toBeNull();
    expect(screen.getByTestId('lateness')).toBeInTheDocument();
    expect(screen.getByLabelText('Attempt ID (audit)')).toBeEnabled();
  });

  it('renders a retryable error instead of zero submission facts on outage', () => {
    readState.error = new Error('submissions unavailable');
    wrap(<AssignmentSubmissions />);
    fireEvent.change(screen.getByLabelText('Assignment ID'), { target: { value: '11111111-1111-4111-8111-111111111111' } });

    expect(screen.getByRole('alert')).toHaveTextContent('Could not load submissions');
    expect(screen.queryByText('No submissions yet')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(readState.refetch).toHaveBeenCalledTimes(1);
  });
});
