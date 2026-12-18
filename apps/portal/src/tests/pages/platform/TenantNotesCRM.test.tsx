import { beforeEach, describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockUseTenantCRMData = vi.hoisted(() => vi.fn());
const saveTenant = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/usePlatformSettings', () => ({
  useTenantCRMData: mockUseTenantCRMData,
  useSaveTenantCRM: () => ({
    mutate: (tenant: unknown) => { void saveTenant(tenant); },
    mutateAsync: (tenant: unknown) => saveTenant(tenant),
    isPending: false,
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

import TenantNotesCRM from '@/pages/platform/TenantNotesCRM';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TenantNotesCRM', () => {
  beforeEach(() => {
    saveTenant.mockReset();
    saveTenant.mockResolvedValue(undefined);
  });

  it('shows a zero tenant count, no tenant rows and the select prompt when CRM data is empty', () => {
    mockUseTenantCRMData.mockReturnValue({ data: [], isLoading: false, error: null });
    const { getByRole, getByText, queryAllByRole } = wrap(<TenantNotesCRM />);
    expect(getByRole('heading', { level: 1, name: 'Tenant CRM' })).toBeInTheDocument();
    expect(getByText('Tenants (0)')).toBeInTheDocument();
    expect(queryAllByRole('button')).toHaveLength(0);
    expect(getByText('Select a tenant to view and edit details')).toBeInTheDocument();
    expect(saveTenant).not.toHaveBeenCalled();
  });

  it('shows a spinner and no tenant list while CRM data loads', () => {
    mockUseTenantCRMData.mockReturnValue({ data: undefined, isLoading: true, error: null });
    const { getByRole, queryByText } = wrap(<TenantNotesCRM />);
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByText(/Tenants \(/)).not.toBeInTheDocument();
  });

  it('shows the load-failure state when CRM data errors', () => {
    mockUseTenantCRMData.mockReturnValue({ data: undefined, isLoading: false, error: new Error('denied') });
    const { getByTestId, queryByText } = wrap(<TenantNotesCRM />);
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(queryByText('Tenant CRM')).not.toBeInTheDocument();
  });

  it('serializes sequential edits and carries the first edit into the second save', async () => {
    mockUseTenantCRMData.mockReturnValue({
      data: [{
        id: 'crm-1',
        tenant_id: 'tenant-1',
        tenant_name: 'Tenant One',
        status: 'lead',
        tags: [],
        notes: [],
      }],
      isLoading: false,
      error: null,
    });
    let resolveFirstSave!: () => void;
    const firstSave = new Promise<void>((resolve) => { resolveFirstSave = resolve; });
    saveTenant
      .mockImplementationOnce(() => firstSave)
      .mockResolvedValueOnce(undefined);

    const { getAllByTestId, getByText } = wrap(<TenantNotesCRM />);
    const editableTag = (tag: string) => getAllByTestId('badge')
      .find((badge) => badge.textContent === tag)!;
    fireEvent.click(getByText('Tenant One').closest('[role="button"]')!);
    fireEvent.click(editableTag('high-value'));
    await waitFor(() => expect(saveTenant).toHaveBeenCalledTimes(1));

    fireEvent.click(editableTag('upsell-opportunity'));
    expect(saveTenant).toHaveBeenCalledTimes(1);

    await act(async () => { resolveFirstSave(); });
    await waitFor(() => expect(saveTenant).toHaveBeenCalledTimes(2));

    expect(saveTenant.mock.calls[0][0]).toEqual(expect.objectContaining({
      tags: ['high-value'],
    }));
    expect(saveTenant.mock.calls[1][0]).toEqual(expect.objectContaining({
      tags: ['high-value', 'upsell-opportunity'],
    }));
  });

  it('reports a rejected edit and rolls the optimistic tag back to confirmed data', async () => {
    mockUseTenantCRMData.mockReturnValue({
      data: [{
        id: 'crm-1',
        tenant_id: 'tenant-1',
        tenant_name: 'Tenant One',
        status: 'lead',
        tags: [],
        notes: [],
      }],
      isLoading: false,
      error: null,
    });
    saveTenant.mockRejectedValueOnce(new Error('write failed'));

    const { getAllByTestId, getByText } = wrap(<TenantNotesCRM />);
    fireEvent.click(getByText('Tenant One').closest('[role="button"]')!);
    const editableTag = () => getAllByTestId('badge')
      .find((badge) => badge.textContent === 'high-value')!;

    expect(editableTag()).toHaveAttribute('variant', 'outline');
    fireEvent.click(editableTag());
    expect(editableTag()).toHaveAttribute('variant', 'default');

    await waitFor(() => expect(getByText('Changes were not saved')).toBeInTheDocument());
    expect(getByText('write failed')).toBeInTheDocument();
    expect(editableTag()).toHaveAttribute('variant', 'outline');
  });
});
