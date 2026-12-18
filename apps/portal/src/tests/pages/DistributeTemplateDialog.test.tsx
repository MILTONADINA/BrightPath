import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import { DistributeTemplateDialog } from '@/pages/DistributeTemplateDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DistributeTemplateDialog', () => {
  const tenants = [{ id: 't1', name: 'Alpha Academy' }, { id: 't2', name: 'Beta High' }];

  it('renders no dialog content while closed', () => {
    wrap(<DistributeTemplateDialog open={false} onOpenChange={vi.fn()} tenants={tenants} isDistributing={false} onDistribute={vi.fn()} />);
    expect(screen.queryByText('Distribute Template')).toBeNull();
    expect(screen.queryByLabelText('Select tenant Alpha Academy')).toBeNull();
  });

  it('lists each tenant and distributes to exactly the checked tenant ids', () => {
    const onDistribute = vi.fn();
    wrap(<DistributeTemplateDialog open onOpenChange={vi.fn()} tenants={tenants} isDistributing={false} onDistribute={onDistribute} />);
    expect(screen.getByText('Distribute Template')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Select tenant Beta High'));
    fireEvent.click(screen.getByText('Distribute'));
    expect(onDistribute).toHaveBeenCalledWith(['t2']);
  });

  it('Cancel asks the owner to close the dialog without distributing', () => {
    const onOpenChange = vi.fn();
    const onDistribute = vi.fn();
    wrap(<DistributeTemplateDialog open onOpenChange={onOpenChange} tenants={tenants} isDistributing={false} onDistribute={onDistribute} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onDistribute).not.toHaveBeenCalled();
  });
});
