import { describe, it, expect, vi } from 'vitest';
import { render, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/hooks/useCommunicationTemplates', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const hookReturn = {
    templates: [
      { id: 'template-alpha', template_name: 'Template Alpha', template_type: 'email', subject_template: 'Alpha subject', default_channels: ['email'], requires_approval: false },
      { id: 'template-beta', template_name: 'Template Beta', template_type: 'sms', subject_template: 'Beta subject', default_channels: ['sms'], requires_approval: true },
    ],
    pendingApprovals: [{ id: 'approval-gamma', status: 'pending' }],
    isLoading: false,
    error: null,
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
    refetch: vi.fn(),
  };
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && key.startsWith('use') ? () => hookReturn : val;
  }
  return mocked;
});

vi.mock('@/components/communication/CommunicationTemplateForm', () => ({ CommunicationTemplateForm: () => <div>CommunicationTemplateForm</div> }));
vi.mock('@/components/communication/ApprovalQueue', () => ({ ApprovalQueue: () => <div>ApprovalQueue</div> }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...props }: any) => <span {...props}>{children}</span> }));
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@mui/icons-material/CheckCircle', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/Description', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/Mail', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/material', () => ({ Box: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));

import CommunicationHub from '@/pages/CommunicationHub';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CommunicationHub', () => {
  it('shows only supported summary metrics with their exact counts', () => {
    const { getByTestId } = wrap(<CommunicationHub />);
    const summary = within(getByTestId('communication-summary'));

    expect(summary.getAllByTestId('card')).toHaveLength(2);
    expect(summary.getByText('Active Templates')).toBeTruthy();
    expect(summary.getByText('2')).toBeTruthy();
    expect(summary.getByText('Ready to use')).toBeTruthy();
    expect(summary.getByText('Pending Approvals')).toBeTruthy();
    expect(summary.getByText('1')).toBeTruthy();
    expect(summary.getByText('Awaiting review')).toBeTruthy();
    expect(summary.queryByText('Messages Sent (30d)')).toBeNull();
    expect(summary.queryByText('Across all channels')).toBeNull();
  });
});
