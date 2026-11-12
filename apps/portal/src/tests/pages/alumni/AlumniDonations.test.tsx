import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
let donationStatsError: Error | null = null;
let donationsData: unknown[] = [];
let donationStatsData: unknown = [];
let online = true;

vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumniDonations: () => ({ data: donationsData, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useAlumniDonationStats: () => ({ data: donationStatsData, isLoading: false, error: donationStatsError, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/hooks/useAlumni', () => ({
  useAlumniStats: () => ({ data: { totalAlumni: 12, activeAlumni: 7 }, isLoading: false, error: null, refetch: vi.fn() })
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

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import AlumniDonations from '@/pages/alumni/AlumniDonations';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AlumniDonations', () => {
  it('INV-TRUTH-001: distinguishes a donation stats outage from zero gifts', () => { donationStatsError = new Error('offline'); const { getByTestId, queryByText } = wrap(<AlumniDonations />); expect(getByTestId('errorstate')).toBeTruthy(); expect(queryByText('Total Donations')).toBeNull(); donationStatsError = null; });
  it('renders without crashing', () => {
    const { container } = wrap(<AlumniDonations />);
    expect(container).toBeTruthy();
  });

  it('renders the real activeAlumni value from useAlumniStats (not a permanent 0)', () => {
    const { container } = wrap(<AlumniDonations />);
    expect(container.textContent).toContain('Active Alumni');
    expect(container.textContent).toContain('7');
  });

  it('BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey BP-BLUEPRINT-0732-AC-001 a populated donations screen and a donation prototype show no completion or availability claim without consent privacy money and release evidence', () => {
    donationsData = [
      { id: 'd1', donor_name: 'Sample Donor', amount: '1500.00', currency: 'UGX', donation_type: 'monetary', donation_date: '2026-03-01', thank_you_sent: true },
      { id: 'd2', donor_name: 'Second Donor', amount: '20.00', currency: null, donation_type: 'monetary', donation_date: '2026-03-02', thank_you_sent: false },
    ];
    donationStatsData = {
      totalDonations: 2, totalAmount: null, currency: null, mixedCurrency: true, unknownCurrency: true,
      amountsByCurrency: [{ currency: 'UGX', amount: '1500.00' }, { currency: null, amount: '20.00' }],
    };
    try {
      const { getByTestId, container } = wrap(<AlumniDonations />);
      const notice = getByTestId('donations-prototype-notice');
      const noticeText = notice.textContent ?? '';
      // The prototype label names every missing evidence class.
      expect(noticeText).toMatch(/prototype/i);
      for (const evidence of ['consent', 'privacy', 'money', 'release evidence']) {
        expect(noticeText.toLowerCase()).toContain(evidence);
      }
      // Outside the notice, a populated screen makes no completion/availability claim.
      const rest = (container.textContent ?? '').replace(noticeText, '');
      expect(rest).not.toMatch(/\b(complete|completed|available|ready|live|launched)\b/i);
      expect(rest).not.toMatch(/track and manage/i);
      // No hardcoded currency: a gift without a recorded currency is never KES or $.
      expect(rest).toContain('UGX 1500.00');
      expect(rest).toContain('20.00 (currency not recorded)');
      expect(rest).not.toMatch(/KES|KSh|\$/);
      // Mixed denominations are never averaged.
      expect(rest).toContain('—');
    } finally {
      donationsData = [];
      donationStatsData = [];
    }
  });

  it('FR-013 offline is explicit: nothing saved locally, no cached donation shown', () => {
    online = false;
    donationsData = [{ id: 'd1', donor_name: 'Cached Donor', amount: '5.00', currency: 'GHS', donation_type: 'monetary', donation_date: '2026-03-01', thank_you_sent: false }];
    try {
      const { getByTestId, container } = wrap(<AlumniDonations />);
      expect(getByTestId('donations-offline').textContent).toMatch(/nothing is saved on this device/i);
      expect(getByTestId('donations-offline').textContent).toMatch(/no donation is cached or queued/i);
      expect(container.textContent).not.toContain('Cached Donor');
    } finally {
      online = true;
      donationsData = [];
    }
  });

  it('denied is distinct from an outage', () => {
    donationStatsError = Object.assign(new Error('forbidden'), { response: { status: 403 } });
    try {
      const { getByTestId, queryByTestId } = wrap(<AlumniDonations />);
      expect(getByTestId('donations-denied')).toBeTruthy();
      expect(queryByTestId('errorstate')).toBeNull();
    } finally {
      donationStatsError = null;
    }
  });
});
