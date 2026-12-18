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

const mockToggle = vi.fn();
let mockWorkflows: any[] = [];
vi.mock('@/hooks/useAutomationWorkflows', () => ({
  useAutomationWorkflows: () => ({ workflows: mockWorkflows, isLoading: false, error: null, toggleWorkflow: mockToggle, deleteWorkflow: vi.fn() })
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, ...props }: any) => (
    <button data-testid="switch" data-checked={String(!!checked)} onClick={() => onCheckedChange?.(!checked)} {...props} />
  )
}));

import AutomationWorkflowsManager from '@/pages/admin/AutomationWorkflowsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AutomationWorkflowsManager', () => {
  it('shows "No workflows" when the tenant has none', () => {
    mockWorkflows = [];
    const { getByText } = wrap(<AutomationWorkflowsManager />);
    expect(getByText('No workflows')).toBeInTheDocument();
  });

  it('reflects the backend is_enabled field in the Status switch (not the non-existent is_active)', () => {
    // Backend response carries `is_enabled`; an enabled workflow must render as checked/active.
    mockWorkflows = [
      { id: 'w1', name: 'Enabled Flow', trigger_type: 'event', is_enabled: true, execution_count: 3, created_at: '2026-01-01T00:00:00Z' },
      { id: 'w2', name: 'Disabled Flow', trigger_type: 'manual', is_enabled: false, execution_count: 0, created_at: '2026-01-01T00:00:00Z' },
    ];
    const { getAllByTestId } = wrap(<AutomationWorkflowsManager />);
    const switches = getAllByTestId('switch');
    expect(switches).toHaveLength(2);
    expect(switches[0].getAttribute('data-checked')).toBe('true');
    expect(switches[1].getAttribute('data-checked')).toBe('false');
  });

  it('toggle sends the canonical enabled payload key the hook expects', () => {
    mockWorkflows = [
      { id: 'w1', name: 'Enabled Flow', trigger_type: 'event', is_enabled: true, execution_count: 0, created_at: '2026-01-01T00:00:00Z' },
    ];
    mockToggle.mockClear();
    const { getAllByTestId } = wrap(<AutomationWorkflowsManager />);
    getAllByTestId('switch')[0].click();
    expect(mockToggle).toHaveBeenCalledWith({ id: 'w1', enabled: false });
  });
});
