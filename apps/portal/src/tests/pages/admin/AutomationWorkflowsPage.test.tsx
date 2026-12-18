import { describe, it, expect, vi, beforeEach } from 'vitest';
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

const toggleWorkflow = vi.fn();
let mockWorkflows: any[] = [];

vi.mock('@/hooks/useAutomationWorkflows', () => ({
  useAutomationWorkflows: () => ({
    workflows: mockWorkflows,
    isLoading: false,
    error: null,
    toggleWorkflow,
    deleteWorkflow: vi.fn(),
    createWorkflow: vi.fn(),
    updateWorkflow: vi.fn(),
  })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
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

import AutomationWorkflowsPage from '@/pages/admin/AutomationWorkflowsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AutomationWorkflowsPage', () => {
  beforeEach(() => {
    toggleWorkflow.mockClear();
    mockWorkflows = [];
  });

  it('shows the no-workflows empty state and toggles nothing when the list is empty', () => {
    const { getByText } = wrap(<AutomationWorkflowsPage />);
    expect(getByText('No workflows')).toBeTruthy();
    expect(toggleWorkflow).not.toHaveBeenCalled();
  });

  it('renders real is_enabled status, execution_count and last_executed_at from the backend contract', () => {
    mockWorkflows = [
      {
        id: 'w1',
        name: 'Enrollment Welcome',
        description: 'Send welcome email',
        trigger_type: 'event',
        is_enabled: true,
        execution_count: 42,
        last_executed_at: '2026-02-03T04:05:06.000Z',
        created_at: '2026-01-01T00:00:00.000Z',
      },
    ];
    const { getAllByText, getByLabelText } = wrap(<AutomationWorkflowsPage />);
    // Status badge reads is_enabled (not the non-existent is_active) -> "Active".
    // ("Active" also appears as a stat-card label, so the badge is an extra match.)
    expect(getAllByText('Active').length).toBeGreaterThanOrEqual(2);
    // execution_count (42) drives both the Executions total stat and the cell.
    expect(getAllByText('42').length).toBeGreaterThanOrEqual(2);
    // An enabled workflow shows a Pause action (icon keys off is_enabled)
    expect(getByLabelText('Pause workflow')).toBeTruthy();
  });

  it('toggle sends the negation of the real is_enabled state (can actually disable)', () => {
    mockWorkflows = [
      {
        id: 'w1',
        name: 'Enabled WF',
        trigger_type: 'event',
        is_enabled: true,
        execution_count: 0,
        last_executed_at: null,
        created_at: '2026-01-01T00:00:00.000Z',
      },
    ];
    const { getByLabelText } = wrap(<AutomationWorkflowsPage />);
    fireEvent.click(getByLabelText('Pause workflow'));
    expect(toggleWorkflow).toHaveBeenCalledWith({ id: 'w1', enabled: false });
  });
});
