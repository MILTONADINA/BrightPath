import { describe, it, expect, vi, beforeEach } from 'vitest';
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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const reads = vi.hoisted(() => ({
  organizationsError: null as Error | null, tenantsError: null as Error | null, templatesError: null as Error | null,
  refetchOrganizations: vi.fn(), refetchTenants: vi.fn(), refetchTemplates: vi.fn(),
}));
vi.mock('@/hooks/useNetworkAnalytics', () => ({
  useOrganizations: () => ({ data: [{ organization_id: 'org-1' }], isLoading: false, error: reads.organizationsError, refetch: reads.refetchOrganizations }),
  useOrganizationTenants: () => ({ data: [], isLoading: false, error: reads.tenantsError, refetch: reads.refetchTenants })
}));
vi.mock('@/hooks/useOwnerPolicies', () => ({ useOwnerPolicies: () => ({ templates: [], isLoading: false, error: reads.templatesError, refetch: reads.refetchTemplates, createTemplate: vi.fn(), isCreating: false, distributeTemplate: vi.fn(), isDistributing: false }) }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ retry }: any) => <button onClick={retry}>Retry policies</button> }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/pages/DistributeTemplateDialog', () => ({
  DistributeTemplateDialog: (props: any) => <div data-testid="DistributeTemplateDialog">{props.children || 'DistributeTemplateDialog'}</div>
}));

import OwnerPolicies from '@/pages/OwnerPolicies';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('OwnerPolicies', () => {
  beforeEach(() => { vi.clearAllMocks(); reads.organizationsError = null; reads.tenantsError = null; reads.templatesError = null; });

  it('shows the Policy Templates heading and the empty-templates state when every read succeeds empty', () => {
    wrap(<OwnerPolicies />);
    expect(screen.getByRole('heading', { level: 1, name: 'Policy Templates' })).toBeInTheDocument();
    expect(screen.getByText('No policy templates yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry policies' })).toBeNull();
  });

  it.each(['organizationsError', 'tenantsError', 'templatesError'] as const)('blocks false policy forms and retries all dependencies when %s occurs', (failedRead) => {
    reads[failedRead] = new Error('policy dependency unavailable');
    wrap(<OwnerPolicies />);
    expect(screen.queryByText('No policy templates yet')).toBeNull();
    expect(screen.queryByText('Create Template')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry policies' }));
    expect(reads.refetchOrganizations).toHaveBeenCalledOnce();
    expect(reads.refetchTenants).toHaveBeenCalledOnce();
    expect(reads.refetchTemplates).toHaveBeenCalledOnce();
  });
});
