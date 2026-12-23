import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const tpl = vi.hoisted(() => ({
  state: {
    templates: undefined as
      | Array<{ id: string; name: string; description: string | null; report_type: string; is_public: boolean; created_at: string }>
      | undefined,
    isLoading: false,
    error: null as Error | null,
  },
  createTemplate: vi.fn(),
  deleteTemplate: vi.fn(),
}));

vi.mock('@/hooks/useReportTemplates', () => ({
  useReportTemplates: () => ({
    ...tpl.state,
    createTemplate: tpl.createTemplate,
    deleteTemplate: tpl.deleteTemplate,
    isCreating: false,
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/pages/admin/ReportTemplateDialogs', () => ({
  CreateReportTemplateDialog: (props: { open: boolean }) => (
    <div data-testid="CreateReportTemplateDialog">{props.open ? 'create-open' : 'create-closed'}</div>
  ),
  DeleteReportTemplateDialog: (props: { deleteTemplateId: string | null; onDelete: () => void }) => (
    <div data-testid="DeleteReportTemplateDialog">
      {props.deleteTemplateId ? <button onClick={props.onDelete}>Confirm delete {props.deleteTemplateId}</button> : null}
    </div>
  ),
}));

import ReportTemplates from '@/pages/admin/ReportTemplates';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ReportTemplates', () => {
  beforeEach(() => {
    tpl.state = { templates: undefined, isLoading: false, error: null };
    tpl.createTemplate.mockClear();
    tpl.deleteTemplate.mockClear();
  });

  it('shows the empty state when the tenant has no templates', () => {
    const { getByText } = wrap(<ReportTemplates />);
    expect(getByText('No report templates yet')).toBeInTheDocument();
    expect(getByText('Create your first template')).toBeInTheDocument();
  });

  it('shows the error state instead of the table when loading fails', () => {
    tpl.state.error = new Error('boom');
    const { getByTestId, queryByText } = wrap(<ReportTemplates />);
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(queryByText('No report templates yet')).not.toBeInTheDocument();
  });

  it('lists each template and deletes only the confirmed one', () => {
    tpl.state.templates = [
      { id: 'rt1', name: 'Fees summary', description: null, report_type: 'finance', is_public: true, created_at: '2026-03-04T10:00:00Z' },
      { id: 'rt2', name: 'Marks sheet', description: 'Termly', report_type: 'academic', is_public: false, created_at: '2026-03-05T10:00:00Z' },
    ];
    const { getByText, getAllByRole } = wrap(<ReportTemplates />);

    expect(getByText('Fees summary')).toBeInTheDocument();
    expect(getByText('Marks sheet')).toBeInTheDocument();
    expect(getByText('Termly')).toBeInTheDocument();
    expect(getByText('Mar 4, 2026')).toBeInTheDocument();

    fireEvent.click(getAllByRole('button', { name: 'Delete template' })[1]);
    expect(tpl.deleteTemplate).not.toHaveBeenCalled();
    fireEvent.click(getByText('Confirm delete rt2'));
    expect(tpl.deleteTemplate).toHaveBeenCalledTimes(1);
    expect(tpl.deleteTemplate).toHaveBeenCalledWith('rt2');
  });
});
