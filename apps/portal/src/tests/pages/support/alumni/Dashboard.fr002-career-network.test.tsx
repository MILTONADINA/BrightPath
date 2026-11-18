import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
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
  useAlumniDirectory: () => ({
    ...reads,
    data: [
      { id: 'a1', graduation_year: 2010, current_occupation: 'Engineer', current_company: 'TechCorp' },
      { id: 'a2', graduation_year: 2015, current_occupation: 'Doctor', current_company: 'City Hospital' },
    ],
    isLoading: false
  }),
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
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumniDonationStats: () => ({ data: null, error: null, isLoading: false }),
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

// Feature 47 FR-002: an optional "Career Network" label activates no job
// capability. The button stays disabled with a "coming soon" title, offers
// no navigation, and no job, filter, qualification or hiring wording appears.
describe('feature 47 FR-002 Career Network stays inert', () => {
  it('FR-002 the Career Network button is disabled, titled coming soon and claims nothing', () => {
    const { getByLabelText, container } = wrap(<AlumniDashboard />);
    const button = getByLabelText('Career Network (coming soon)') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('title')).toMatch(/coming soon/i);
    expect(button.getAttribute('href')).toBeNull();
    const text = container.textContent ?? '';
    expect(text).not.toMatch(/qualified|guaranteed|hired|apply now|job board/i);
  });
});
