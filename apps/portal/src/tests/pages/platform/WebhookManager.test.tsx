import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const webhookRow = {
  id: 'wh-1',
  name: 'Slack',
  url: 'https://hooks.example.com/abc',
  events: ['student.created'],
  is_active: true,
  failure_count: 0,
  created_at: '2026-01-01T00:00:00.000Z',
};

const hookState = vi.hoisted(() => ({
  data: [] as unknown[],
  deleteMutate: vi.fn(),
}));

vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: () => ({ data: hookState.data, isLoading: false, error: null }),
  useSavePlatformSettingsArrayItem: () => ({ mutate: vi.fn(), isPending: false }),
  useDeletePlatformSettingsArrayItem: () => ({ mutate: hookState.deleteMutate, isPending: false }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/pages/platform/WebhookEditDialog', () => ({
  WebhookEditDialog: (props: any) => <div data-testid="WebhookEditDialog">{props.children || 'WebhookEditDialog'}</div>
}));

import WebhookManager from '@/pages/platform/WebhookManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('WebhookManager', () => {
  beforeEach(() => {
    hookState.data = [webhookRow];
    hookState.deleteMutate.mockClear();
  });

  it('lists the saved Slack target and its delete button removes exactly that id from the webhooks setting', () => {
    const { getByText, getByRole } = wrap(<WebhookManager />);
    expect(getByText('Slack')).toBeTruthy();
    expect(getByText('https://hooks.example.com/abc')).toBeTruthy();
    expect(hookState.deleteMutate).not.toHaveBeenCalled();
    fireEvent.click(getByRole('button', { name: 'Delete Slack' }));
    expect(hookState.deleteMutate).toHaveBeenCalledTimes(1);
    expect(hookState.deleteMutate).toHaveBeenCalledWith({
      key: 'webhooks',
      existingItems: [webhookRow],
      itemId: 'wh-1',
    });
  });

  it('with no saved targets shows the empty message instead of a table', () => {
    hookState.data = [];
    const { getByText, queryByText } = wrap(<WebhookManager />);
    expect(getByText('No webhook probe targets configured')).toBeTruthy();
    expect(queryByText('Slack')).toBeNull();
  });

  it('offers no webhook test action (feature 76 FR-001: the probe is unadmitted)', () => {
    const { queryByLabelText } = wrap(<WebhookManager />);
    expect(queryByLabelText('Test Slack')).toBeNull();
  });

  it('does not claim automatic dispatch state that no dispatcher implements', () => {
    const { getByText, queryByText } = wrap(<WebhookManager />);
    expect(getByText('Saved Probe Targets')).toBeTruthy();
    expect(queryByText('Active')).toBeNull();
    expect(queryByText('Failing')).toBeNull();
    expect(queryByText('Events')).toBeNull();
    expect(queryByText('Status')).toBeNull();
  });
});
