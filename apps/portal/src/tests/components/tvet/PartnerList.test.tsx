import { beforeEach, describe, it, expect, vi } from 'vitest';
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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/tvet/PartnerFormDialog', () => ({
  PartnerFormDialog: (props: any) => <div data-testid="PartnerFormDialog">{props.children || 'PartnerFormDialog'}</div>
}));

vi.mock('@/components/tvet/PartnerTable', () => ({
  PartnerTable: ({ partners }: { partners: Array<{ id: string; company_name: string }> }) => (
    <ul data-testid="PartnerTable">{partners.map((p) => <li key={p.id}>{p.company_name}</li>)}</ul>
  ),
}));

const tvetApi = vi.hoisted(() => ({ fetchPartners: vi.fn() }));
vi.mock('@/lib/api/tvet', () => ({
  fetchPartners: tvetApi.fetchPartners,
  createPartner: vi.fn(),
  updatePartner: vi.fn(),
  deletePartner: vi.fn(),
}));

import { PartnerList } from '@/components/tvet/PartnerList';

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('PartnerList', () => {
  beforeEach(() => {
    tvetApi.fetchPartners.mockReset();
  });

  it('shows the loading message until partners arrive', () => {
    tvetApi.fetchPartners.mockReturnValue(new Promise(() => undefined));
    const { getByText } = wrap(<PartnerList />);
    expect(getByText('Loading partners...')).toBeInTheDocument();
  });

  it('fetches the partners once and hands every one to the admin partner table', async () => {
    tvetApi.fetchPartners.mockResolvedValue([
      { id: 'p1', company_name: 'Kenya Power' },
      { id: 'p2', company_name: 'Safaricom' },
    ]);
    const { findByText, getByText } = wrap(<PartnerList />);
    expect(await findByText('Kenya Power')).toBeInTheDocument();
    expect(getByText('Safaricom')).toBeInTheDocument();
    expect(tvetApi.fetchPartners).toHaveBeenCalledTimes(1);
  });

  it('shows the failure message instead of an empty table when partners cannot be loaded', async () => {
    tvetApi.fetchPartners.mockRejectedValue(new Error('tvet API down'));
    const { findByText, queryByTestId } = wrap(<PartnerList />);
    expect(await findByText('Failed to load partners: tvet API down', {}, { timeout: 6000 })).toBeInTheDocument();
    expect(queryByTestId('PartnerTable')).toBeNull();
  }, 10000);
});
