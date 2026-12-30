import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import { ReferralPartnersTable } from '@/pages/platform/ReferralPartnersTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const samplePartners = [
  {
    id: 'partner-1',
    name: 'Jane Doe',
    email: 'jane@example.com',
    referral_code: 'JANE2026',
    commission_rate: 10,
    currency: 'USD',
    total_referrals: 20,
    successful_conversions: 15,
    total_earned: '75000.00',
    pending_payout: '10000.00',
  },
  {
    id: 'partner-2',
    name: 'John Smith',
    email: 'john@example.com',
    referral_code: 'JOHN2026',
    commission_rate: 8,
    currency: null,
    total_referrals: 5,
    successful_conversions: 3,
    total_earned: '15000.00',
    pending_payout: '0.00',
  },
];

describe('ReferralPartnersTable', () => {
  it('shows each partner\'s identity, code, rate and conversions and records a payout for that partner', () => {
    const onPayout = vi.fn();
    const { getByText, getAllByRole } = wrap(
      <ReferralPartnersTable partners={samplePartners} onPayout={onPayout} />
    );
    expect(getByText('Jane Doe')).toBeInTheDocument();
    expect(getByText('jane@example.com')).toBeInTheDocument();
    expect(getByText('JANE2026')).toBeInTheDocument();
    expect(getByText('10%')).toBeInTheDocument();
    expect(getByText('15/20')).toBeInTheDocument();
    expect(getByText('USD 10,000')).toBeInTheDocument();
    const payoutButtons = getAllByRole('button', { name: /record payout/i });
    expect(payoutButtons).toHaveLength(2);
    expect(payoutButtons[0]).toBeEnabled();
    fireEvent.click(payoutButtons[0]);
    expect(onPayout).toHaveBeenCalledTimes(1);
    expect(onPayout).toHaveBeenCalledWith('partner-1');
  });

  it('renders only the header row and no payout actions for an empty partners list', () => {
    const { getAllByTestId, getByText, queryByRole } = wrap(
      <ReferralPartnersTable partners={[]} onPayout={vi.fn()} />
    );
    expect(getByText('Partner')).toBeInTheDocument();
    expect(getAllByTestId('tablerow')).toHaveLength(1);
    expect(queryByRole('button', { name: /record payout/i })).not.toBeInTheDocument();
  });

  it('renders partner rows for each partner', () => {
    const { getAllByTestId } = wrap(
      <ReferralPartnersTable partners={samplePartners} onPayout={vi.fn()} />
    );
    expect(getAllByTestId('tablerow').length).toBeGreaterThanOrEqual(samplePartners.length);
  });

  it('shows explicit USD and disables payout when a legacy row has no currency', () => {
    const { getByText, getAllByTestId } = wrap(
      <ReferralPartnersTable partners={samplePartners} onPayout={vi.fn()} />
    );
    expect(getByText('USD 75,000')).toBeTruthy();
    expect(getAllByTestId('tablecell').some((cell) => cell.textContent === 'Currency not recorded')).toBe(true);
    const buttons = getAllByTestId('button') as HTMLButtonElement[];
    expect(buttons[1]).toBeDisabled();
  });
});
