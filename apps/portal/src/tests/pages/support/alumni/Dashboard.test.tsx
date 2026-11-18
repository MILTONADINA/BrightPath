import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'org-1', hasRole: () => false, profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }),
}));

// Mutable so the mixed-currency case can be exercised without a second copy
// of this mock tree.
const alumniMoney = vi.hoisted(() => ({
  totalContributionAmount: 50000 as number | null,
  contributionCurrency: 'KES' as string | null,
  mixedCurrency: false,
  contributionAmountsByCurrency: [] as Array<{ currency: string | null; amount: number; count: number }>,
  donationCurrency: 'KES' as string | null,
}));
const reads = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => <button data-testid="read-error" onClick={retry}>Alumni data unavailable</button>,
}));

vi.mock('@/hooks/useAlumni', () => ({
  // Real /alumni/stats/overview shape (totalContributionAmount + graduationYearBreakdown),
  // not the fabricated graduationClasses/totalDonations the dashboard used to misread as 0.
  useAlumniStats: () => ({ data: { totalAlumni: 120, activeAlumni: 90, totalContributions: 8, totalContributionAmount: alumniMoney.totalContributionAmount, contributionCurrency: alumniMoney.contributionCurrency, mixedCurrency: alumniMoney.mixedCurrency, contributionAmountsByCurrency: alumniMoney.contributionAmountsByCurrency, upcomingEvents: 3, graduationYearBreakdown: [{ graduation_year: 2020 }, { graduation_year: 2021 }] }, isLoading: false, ...reads }),
  useAlumniEvents: () => ({
    ...reads,
    data: [
      { id: 'e1', title: 'Annual Reunion', event_date: '2025-12-01', location: 'School Hall', event_type: 'reunion' }
    ]
  }),
  useAlumniDonations: () => ({
    ...reads,
    data: [
      { id: 'd1', amount: 5000, currency: alumniMoney.donationCurrency, purpose: 'Library Fund' }
    ]
  }),
  useCreateAlumniEvent: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
}));

vi.mock('@/lib/api/alumni', () => ({}));

const donationRead = vi.hoisted(() => ({
  data: {
    source: 'finance_ledger' as const,
    totalDonations: 8,
    totalAmount: '50000.00',
    currency: 'KES',
    mixedCurrency: false,
    amountsByCurrency: [{ currency: 'KES', amount: '50000.00', count: 8 }],
    unprovedCount: 0,
    unreconciledCount: 0,
    ledgerCorrectedCount: 0,
    legacyUnverifiedCount: 0,
    complete: true,
  } as {
    source: 'finance_ledger';
    totalDonations: number;
    totalAmount: string | null;
    currency: string | null;
    mixedCurrency: boolean;
    amountsByCurrency: Array<{ currency: string; amount: string; count: number }>;
    unprovedCount: number;
    unreconciledCount: number;
    ledgerCorrectedCount: number;
    legacyUnverifiedCount: number;
    complete: boolean;
  } | null,
  error: null as Error | null,
}));

vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumniDonationStats: () => ({ data: donationRead.data, error: donationRead.error, isLoading: false }),
}));

vi.mock('@/pages/alumni/outcomes/AlumniOutcomeTilesSection', () => ({
  AlumniOutcomeTilesSection: () => <div data-testid="outcome-tiles" />,
}));

vi.mock('@/pages/alumni/contributions/LegacyClaimsPanel', () => ({
  LegacyClaimsPanel: () => <div data-testid="legacy-claims" />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/pages/alumni/directory/AlumniDirectorySearch', () => ({
  AlumniDirectorySearch: ({ embedded }: { embedded?: boolean }) => (
    <div data-testid="grant-bound-directory" data-embedded={String(!!embedded)} />
  ),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value }: any) => <div data-testid="tabs" data-value={value}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, ...props }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} {...props} />
  )
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

import AlumniDashboard from '@/pages/support/alumni/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

afterEach(() => {
  reads.error = null;
  reads.refetch.mockClear();
});

describe('AlumniDashboard', () => {
  it('renders an outage instead of zero totals and empty alumni histories', () => {
    reads.error = new Error('alumni offline');
    const { getByTestId, queryByText } = wrap(<AlumniDashboard />);
    expect(getByTestId('read-error')).toBeTruthy();
    getByTestId('read-error').click();
    expect(reads.refetch).toHaveBeenCalledTimes(2);
    expect(queryByText('Registered Alumni')).toBeNull();
    expect(queryByText('No donations yet')).toBeNull();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<AlumniDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders Alumni Dashboard heading', () => {
    const { getByText } = wrap(<AlumniDashboard />);
    expect(getByText('Alumni Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getByText, getAllByText } = wrap(<AlumniDashboard />);
    expect(getByText('Alumni records')).toBeTruthy();
    expect(getByText('Graduation class records')).toBeTruthy();
    // "Upcoming Events" appears in stat card and may appear in tab content
    expect(getAllByText('Upcoming Events').length).toBeGreaterThan(0);
    expect(getByText('Donation records (total)')).toBeTruthy();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<AlumniDashboard />);
    expect(getByTestId('tab-directory')).toBeTruthy();
    expect(getByTestId('tab-events')).toBeTruthy();
    expect(getByTestId('tab-donations')).toBeTruthy();
    expect(getByTestId('tab-outreach')).toBeTruthy();
  });

  it('FR-001 FR-002 US-45.1 the directory tab is the grant-bound directory, not a free-text GET /alumni search', () => {
    const { getByTestId, queryByPlaceholderText } = wrap(<AlumniDashboard />);
    expect(getByTestId('grant-bound-directory').getAttribute('data-embedded')).toBe('true');
    expect(queryByPlaceholderText('Search...')).toBeNull();
  });

  it('renders event in events tab', () => {
    const { getByText } = wrap(<AlumniDashboard />);
    expect(getByText('Annual Reunion')).toBeTruthy();
  });

  it('renders donation in donations tab', () => {
    const { getByText, getByTestId } = wrap(<AlumniDashboard />);
    expect(getByText('Unverified donation claims')).toBeTruthy();
    expect(getByTestId('legacy-claims')).toBeTruthy();
  });

  it('renders Newsletter button', () => {
    const { getByText } = wrap(<AlumniDashboard />);
    expect(getByText('Newsletter')).toBeTruthy();
  });

  it('renders Create Event button', () => {
    const { getByText } = wrap(<AlumniDashboard />);
    expect(getByText('Create Event')).toBeTruthy();
  });

  it('renders stat counts from mocked data', () => {
    const { getByText } = wrap(<AlumniDashboard />);
    expect(getByText('120')).toBeTruthy();
  });

  it('keeps Create disabled until both title and date are supplied', () => {
    const { getByText, getByRole, queryByLabelText } = wrap(<AlumniDashboard />);
    fireEvent.click(getByText('Create Event'));
    expect(getByText('Create alumni event')).toBeTruthy();
    // Feature 46: a new event is a draft. Save stays disabled until the
    // required version fields are present, and there is no typed money field.
    expect((getByRole('button', { name: 'Save draft' }) as HTMLButtonElement).disabled).toBe(true);
    expect(queryByLabelText(/amount/i)).toBeNull();
  });

  // The page hard-coded en-KE/KES and coerced the total with `|| 0`. The
  // backend sets totalContributionAmount to null ON PURPOSE when donations span
  // more than one currency (alumni-events-stats.helper.ts), so a school with
  // real naira and shilling donations saw a confident "KSh 0.00".
  describe('REGRESSION: donation totals', () => {
    afterEach(() => {
      donationRead.error = null;
      donationRead.data = {
        source: 'finance_ledger',
        totalDonations: 8,
        totalAmount: '50000.00',
        currency: 'KES',
        mixedCurrency: false,
        amountsByCurrency: [{ currency: 'KES', amount: '50000.00', count: 8 }],
        unprovedCount: 0,
        unreconciledCount: 0,
        ledgerCorrectedCount: 0,
        legacyUnverifiedCount: 0,
        complete: true,
      };
    });

    it('never renders a deliberate null total as zero money', () => {
      donationRead.data = {
        ...donationRead.data!,
        totalAmount: null,
        currency: null,
        mixedCurrency: true,
        complete: true,
        amountsByCurrency: [
          { currency: 'KES', amount: '50000.00', count: 4 },
          { currency: 'NGN', amount: '90000.00', count: 2 },
        ],
      };
      const { queryByText, getByText } = wrap(<AlumniDashboard />);
      expect(queryByText('KSh 0.00')).toBeNull();
      expect(queryByText('KSh 0')).toBeNull();
      expect(getByText('KSh 50,000 + ₦ 90,000')).toBeTruthy();
    });

    it('says so when the backend could not produce a total at all', () => {
      donationRead.data = {
        ...donationRead.data!,
        totalAmount: null,
        currency: null,
        mixedCurrency: false,
        complete: false,
        amountsByCurrency: [],
      };
      const { getByText, queryByText } = wrap(<AlumniDashboard />);
      expect(getByText('Total unavailable')).toBeTruthy();
      expect(queryByText('KSh 0.00')).toBeNull();
    });

    it('labels a single-currency total in that currency, not KES', () => {
      donationRead.data = {
        ...donationRead.data!,
        totalAmount: '90000.00',
        currency: 'NGN',
        mixedCurrency: false,
        complete: true,
        amountsByCurrency: [{ currency: 'NGN', amount: '90000.00', count: 2 }],
      };
      const { getByText, queryByText } = wrap(<AlumniDashboard />);
      expect(getByText('₦ 90,000')).toBeTruthy();
      expect(queryByText(/KSh/)).toBeNull();
    });

    it('formats each donation row in its OWN currency', () => {
      donationRead.data = {
        ...donationRead.data!,
        totalAmount: '5000.00',
        currency: 'GHS',
        mixedCurrency: false,
        complete: true,
        amountsByCurrency: [{ currency: 'GHS', amount: '5000.00', count: 1 }],
      };
      const { getByText } = wrap(<AlumniDashboard />);
      const text = document.body.textContent ?? '';
      expect(text).toMatch(/₵\s*5,000/);
      expect(text).not.toMatch(/KSh/);
    });
  });
});
