import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const spies = vi.hoisted(() => ({
  toast: vi.fn(),
  save: vi.fn(),
  partners: null as unknown[] | null,
  referrals: null as unknown[] | null,
  failedKey: '',
}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: spies.toast }) }));

vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: (key: string) => ({
    data: key === 'referral_partners' ? spies.partners : spies.referrals,
    isLoading: false,
    error: key === spies.failedKey ? new Error(`${key} offline`) : null,
    refetch: vi.fn(),
  }),
  useSavePlatformSettingsArrayItem: () => ({ mutate: spies.save, isPending: false }),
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

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

// Expose one payout trigger per partner so the page's payout path is drivable.
vi.mock('@/pages/platform/ReferralPartnersTable', () => ({
  ReferralPartnersTable: ({ partners = [], onPayout }: any) => (
    <div data-testid="ReferralPartnersTable">
      {partners.map((p: any) => (
        <button key={p.id} data-testid={`payout-${p.id}`} onClick={() => onPayout(p.id)}>
          Record payout
        </button>
      ))}
    </div>
  ),
}));

import ReferralProgramManager from '@/pages/platform/ReferralProgramManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ReferralProgramManager', () => {
  beforeEach(() => { spies.failedKey = ''; });
  it('shows the Referral Program heading and hands every loaded partner to the partners table', () => {
    const partner = (id: string, name: string) => ({
      id, name, email: `${id}@partner.example`, referral_code: id.toUpperCase(), commission_rate: 10,
      currency: 'KES', total_referrals: 0, successful_conversions: 0, total_earned: '0.00',
      pending_payout: '0.00', created_at: '2026-01-01T00:00:00Z', is_active: true,
    });
    spies.partners = [partner('p1', 'Alpha Partners'), partner('p2', 'Beta Partners')];
    spies.referrals = [];
    wrap(<ReferralProgramManager />);
    expect(screen.getByRole('heading', { level: 1, name: 'Referral Program' })).toBeInTheDocument();
    expect(screen.getByText('Referral Partners')).toBeInTheDocument();
    expect(screen.getByTestId('payout-p1')).toBeInTheDocument();
    expect(screen.getByTestId('payout-p2')).toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).not.toBeInTheDocument();
    expect(spies.save).not.toHaveBeenCalled();
  });

  it('surfaces a referrals outage instead of zero referral KPIs', () => {
    spies.failedKey = 'referrals';
    wrap(<ReferralProgramManager />);
    expect(screen.getByTestId('errorstate')).toBeInTheDocument();
    expect(screen.queryByTestId('ReferralPartnersTable')).not.toBeInTheDocument();
  });
});
