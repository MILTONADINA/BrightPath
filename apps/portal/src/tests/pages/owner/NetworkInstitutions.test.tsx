import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/api/owner', () => ({
  fetchOwnerInstitutions: vi.fn(),
  createSchool: vi.fn(),
  fetchOwnerOrganization: vi.fn()
}));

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
  DialogTrigger: ({ children, ...props }: any) => <div data-testid="dialogtrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

import NetworkInstitutions from '@/pages/owner/NetworkInstitutions';
import { fetchOwnerInstitutions, fetchOwnerOrganization, type TenantWithSchools } from '@/lib/api/owner';

const lakeview: TenantWithSchools = {
  id: 'inst-1', name: 'Lakeview Academy', status: 'active', schools: [],
  school_count: 3, student_count: 420, staff_count: 31, created_at: '2026-01-01T00:00:00Z',
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('NetworkInstitutions', () => {
  it('fetches the owner institutions and shows each one with its school and student counts', async () => {
    vi.mocked(fetchOwnerInstitutions).mockResolvedValue([lakeview]);
    vi.mocked(fetchOwnerOrganization).mockResolvedValue(null);
    const freshQc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={freshQc}><MemoryRouter><NetworkInstitutions /></MemoryRouter></QueryClientProvider>);
    expect(screen.getByRole('heading', { level: 1, name: 'Institutions' })).toBeInTheDocument();
    const card = (await screen.findByText('Lakeview Academy')).closest('[data-testid="card"]');
    expect(card).toHaveTextContent('Schools: 3');
    expect(card).toHaveTextContent('Students: 420');
    expect(fetchOwnerInstitutions).toHaveBeenCalledTimes(1);
    expect(fetchOwnerOrganization).toHaveBeenCalledTimes(1);
  });

  it('does not render the unwired Country Code field (dead UI removed)', () => {
    const { queryByText, queryByPlaceholderText } = wrap(<NetworkInstitutions />);
    // The Country Code input was never forwarded to createSchool, so the
    // misleading control must be gone — only Institution Name + Type remain.
    expect(queryByText('Country Code')).toBeNull();
    expect(queryByPlaceholderText('KE')).toBeNull();
    expect(queryByText('Institution Name')).not.toBeNull();
    expect(queryByText('Type')).not.toBeNull();
  });
});
