import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const gdprState = vi.hoisted(() => ({ requests: [] as Array<Record<string, unknown>>, mutate: vi.fn() }));
vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: () => ({ data: gdprState.requests, isLoading: false, error: null }),
  useSavePlatformSettingsArrayItem: () => ({ mutate: gdprState.mutate, isPending: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/pages/platform/GDPRRequestsTable', () => ({
  GDPRRequestsTable: (props: any) => <div data-testid="GDPRRequestsTable">
    {props.requests.map((request: any) => request.status === 'pending' ? <React.Fragment key={request.id}>
      <button onClick={() => props.onProcess(request.id, 'approve')}>Approve {request.id}</button>
      <button onClick={() => props.onProcess(request.id, 'reject')}>Reject {request.id}</button>
    </React.Fragment> : <button key={request.id} onClick={() => props.onProcess(request.id, 'complete')}>Complete {request.id}</button>)}
  </div>
}));

import GDPRDataExportTools from '@/pages/platform/GDPRDataExportTools';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GDPRDataExportTools', () => {
  beforeEach(() => {
    gdprState.mutate.mockClear();
    gdprState.requests = [];
  });

  it('shows an em dash average and zero counts when there are no requests', () => {
    wrap(<GDPRDataExportTools />);
    expect(screen.getByRole('heading', { level: 1, name: /GDPR & Data Privacy/ })).toBeInTheDocument();
    expect(screen.getByTestId('avg-fulfilment')).toHaveTextContent('—');
    const counts = screen.getAllByTestId('cardcontent').slice(0, 3).map((el) => el.textContent);
    expect(counts).toEqual(['0', '0', '0']);
    expect(gdprState.mutate).not.toHaveBeenCalled();
  });

  it('derives total, pending, completed and average fulfilment days from the request rows', () => {
    gdprState.requests = [
      { id: 'r1', type: 'export', tenant_id: 't1', tenant_name: 'T1', requester_email: 'a@x.test', status: 'completed', created_at: '2026-08-01T00:00:00Z', completed_at: '2026-08-04T00:00:00Z' },
      { id: 'r2', type: 'export', tenant_id: 't1', tenant_name: 'T1', requester_email: 'b@x.test', status: 'completed', created_at: '2026-08-01T00:00:00Z', completed_at: '2026-08-02T00:00:00Z' },
      { id: 'r3', type: 'access', tenant_id: 't2', tenant_name: 'T2', requester_email: 'c@x.test', status: 'pending', created_at: '2026-08-05T00:00:00Z' },
    ];
    wrap(<GDPRDataExportTools />);
    const counts = screen.getAllByTestId('cardcontent').slice(0, 3).map((el) => el.textContent);
    expect(counts).toEqual(['3', '1', '2']);
    expect(screen.getByTestId('avg-fulfilment')).toHaveTextContent('2.0 days');
  });

  it('connects approve, reject, and complete actions to the status mutation', () => {
    gdprState.requests = [
      { id: 'pending-tag', type: 'export', tenant_id: 't1', tenant_name: 'Tenant One', requester_email: 'one@example.test', status: 'pending', created_at: '2026-08-17' },
      { id: 'processing-tag', type: 'access', tenant_id: 't2', tenant_name: 'Tenant Two', requester_email: 'two@example.test', status: 'processing', created_at: '2026-08-17' },
    ];
    expect(gdprState.requests).toHaveLength(2);
    wrap(<GDPRDataExportTools />);
    fireEvent.click(screen.getByText('Approve pending-tag'));
    fireEvent.click(screen.getByText('Reject pending-tag'));
    fireEvent.click(screen.getByText('Complete processing-tag'));

    const updates = gdprState.mutate.mock.calls.map(([payload]) => payload.item.status);
    expect(updates).toEqual(['processing', 'rejected', 'completed']);
  });

  it('does not falsely promise permanent deletion in the confirm dialog', () => {
    const { container } = wrap(<GDPRDataExportTools />);
    const text = container.textContent ?? '';
    // The page is a compliance ledger and does not itself erase tenant data;
    // it must not claim data "will be permanently deleted".
    expect(text).not.toMatch(/will be permanently deleted/i);
    expect(text).toMatch(/does not itself erase tenant data/i);
    expect(text).toMatch(/Mark Fulfilled/);
  });
});
