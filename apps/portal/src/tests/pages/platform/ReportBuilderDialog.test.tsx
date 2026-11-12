import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ ...props }: any) => <input type="checkbox" data-testid="checkbox" {...props} />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/hooks/usePlatform', () => ({
  useCustomReports: () => ({ data: [], isLoading: false }),
  useCustomReportMutations: () => ({ saveReport: { mutate: vi.fn() } }),
}));

import { ReportBuilderDialog } from '@/pages/platform/ReportBuilderDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleReport = {
  id: 'report-new',
  name: 'Tenant Summary',
  description: 'Summary of all tenants',
  data_source: 'src-1',
  columns: ['name', 'country'],
  filters: [],
  schedule: null,
  query_type: 'src-1',
  parameters: {},
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const dataSources = [
  { id: 'src-1', name: 'Tenants', columns: ['name', 'country', 'level'] },
  { id: 'src-2', name: 'Invoices', columns: ['invoice_number', 'amount', 'status'] },
];

describe('ReportBuilderDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <ReportBuilderDialog
        open={false}
        onOpenChange={vi.fn()}
        editing={null}
        onEditingChange={vi.fn()}
        onSave={vi.fn()}
        dataSources={dataSources}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders when open with a report', () => {
    const { getByTestId } = wrap(
      <ReportBuilderDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={sampleReport}
        onEditingChange={vi.fn()}
        onSave={vi.fn()}
        dataSources={dataSources}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders when open with null editing', () => {
    const { getByTestId } = wrap(
      <ReportBuilderDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={null}
        onEditingChange={vi.fn()}
        onSave={vi.fn()}
        dataSources={dataSources}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });
});
