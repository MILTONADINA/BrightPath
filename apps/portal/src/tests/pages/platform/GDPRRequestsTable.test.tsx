import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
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
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { GDPRRequestsTable } from '@/pages/platform/GDPRRequestsTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GDPRRequestsTable', () => {
  it('shows only the column headers when no requests have loaded', () => {
    const { getByText, getAllByTestId } = wrap(
      <GDPRRequestsTable requests={undefined} onProcess={vi.fn()} onConfirmDelete={vi.fn()} />
    );
    expect(getByText('Data Requests')).toBeTruthy();
    expect(getByText('Requester')).toBeTruthy();
    expect(getAllByTestId('tablerow')).toHaveLength(1);
  });

  it('routes pending approve/reject to onProcess and a processing deletion to onConfirmDelete', () => {
    const onProcess = vi.fn();
    const onConfirmDelete = vi.fn();
    const base = {
      tenant_id: 't1', tenant_name: 'Springfield High', requester_email: 'admin@springfield.edu',
      created_at: new Date().toISOString(),
    };
    const pending = { ...base, id: 'r-pending', type: 'export' as const, status: 'pending' as const };
    const deletion = { ...base, id: 'r-delete', type: 'deletion' as const, status: 'processing' as const };
    const { getByText, getAllByTestId } = wrap(
      <GDPRRequestsTable requests={[pending, deletion]} onProcess={onProcess} onConfirmDelete={onConfirmDelete} />
    );
    expect(getAllByTestId('tablerow')).toHaveLength(3);
    expect(getByText('Data Export')).toBeTruthy();
    expect(getByText('Deletion')).toBeTruthy();

    fireEvent.click(getByText('Approve'));
    expect(onProcess).toHaveBeenCalledWith('r-pending', 'approve');
    fireEvent.click(getByText('Reject'));
    expect(onProcess).toHaveBeenCalledWith('r-pending', 'reject');

    fireEvent.click(getByText('Complete'));
    expect(onConfirmDelete).toHaveBeenCalledWith(deletion);
    expect(onProcess).not.toHaveBeenCalledWith('r-delete', 'complete');
  });

  it('wires the completed-request Download button to open the export URL safely', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const completed = [{
      id: 'r1',
      type: 'export' as const,
      tenant_id: 't1',
      tenant_name: 'Springfield High',
      requester_email: 'admin@springfield.edu',
      status: 'completed' as const,
      created_at: new Date().toISOString(),
      download_url: '/exports/springfield-export.zip',
    }];
    const { getByText } = wrap(
      <GDPRRequestsTable requests={completed} onProcess={vi.fn()} onConfirmDelete={vi.fn()} />
    );
    getByText('Download').closest('[data-testid="button"]')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true })
    );
    expect(openSpy).toHaveBeenCalledWith(
      '/exports/springfield-export.zip',
      '_blank',
      'noopener,noreferrer'
    );
    openSpy.mockRestore();
  });
});
