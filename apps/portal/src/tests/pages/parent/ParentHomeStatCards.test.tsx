import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { FeeCurrencyResolution } from '@/lib/fee-currency';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'parent' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import { ParentHomeStatCards } from '@/pages/parent/ParentHomeStatCards';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const summary = { totalOwed: '310000.00', totalPaid: '0.00', balance: '310000.00', invoices: [] };

const renderCards = (
  feeCurrency: FeeCurrencyResolution,
  academicPerformance: { average: number; grade: string | null; termName?: string } | null = null,
  feeAvailable = true,
  attendanceSummary: { present: number; absent: number; late: number; rate: number } | null = { present: 1, absent: 0, late: 0, rate: 100 },
) =>
  wrap(
    <ParentHomeStatCards
      feeSummary={summary}
      feeCurrency={feeCurrency}
      feeAvailable={feeAvailable}
      academicPerformance={academicPerformance}
      attendanceSummary={attendanceSummary}
      unreadCount={0}
      onNavigate={vi.fn()}
    />
  );

describe('ParentHomeStatCards', () => {
  it('renders the balance in the tenant currency the server reported', () => {
    const { getByText } = renderCards({ kind: 'single', currency: 'USD' });
    expect(getByText(/310,000/)).toBeTruthy();
    expect(getByText(/\$|USD/)).toBeTruthy();
  });

  // Regression: the totals sum across every owing invoice and invoices.currency
  // is per row, so no denomination describes them. formatCurrency's default
  // parameter stamped "KSh" on KES 300,000 + USD 10,000.
  it('refuses to stamp a denomination on a cross-currency sum', () => {
    const { getByText, queryByText } = renderCards({ kind: 'mixed' });
    expect(getByText('Mixed currencies')).toBeTruthy();
    expect(queryByText(/KSh/)).toBeNull();
  });

  // An older backend omits the currency set entirely — unknown, not KES.
  it('says the currency is unavailable rather than assuming KES', () => {
    const { getByText, queryByText } = renderCards({ kind: 'unavailable' });
    expect(getByText('Currency unavailable')).toBeTruthy();
    expect(queryByText(/KSh/)).toBeNull();
  });

  it('shows the outstanding-balance caption when money is owed', () => {
    const { getByText } = renderCards({ kind: 'single', currency: 'KES' });
    expect(getByText('Outstanding balance')).toBeTruthy();
  });

  // INV-TRUTH-001: a rejected fee read cannot make a payment-status claim.
  it('shows an unavailable fee status instead of paid/outstanding after an outage', () => {
    const { getByText, queryByText } = renderCards({ kind: 'unavailable' }, null, false);
    expect(getByText('Fee status unavailable')).toBeTruthy();
    expect(queryByText('Fully paid')).toBeNull();
    expect(queryByText('Outstanding balance')).toBeNull();
  });

  it('shows attendance as unavailable instead of rendering a plausible 0%', () => {
    const { getByText, queryByText } = renderCards({ kind: 'single', currency: 'KES' }, null, true, null);
    expect(getByText('Attendance could not be loaded')).toBeTruthy();
    expect(queryByText('0%')).toBeNull();
  });

  it('labels unread messages as the capped loaded inbox window', () => {
    const { getByText, queryByText } = renderCards({ kind: 'single', currency: 'KES' });
    expect(getByText('Unread messages loaded (100 maximum)')).toBeTruthy();
    expect(queryByText('Unread Messages')).toBeNull();
  });

  // INV-CONTRACT-006: the letter is the school's, or there is no letter.
  it("prints the school's band label for the term average", () => {
    const { getByText } = renderCards({ kind: 'single', currency: 'KES' }, { average: 82, grade: 'MERIT' });
    expect(getByText('Grade: MERIT')).toBeTruthy();
  });

  it('prints an explicit absence, not a fabricated letter, when no scale is available', () => {
    const { getByText, queryByText } = renderCards(
      { kind: 'single', currency: 'KES' },
      { average: 82, grade: null }
    );
    expect(getByText(/no school grading scale available/i)).toBeTruthy();
    expect(queryByText(/^Grade: /)).toBeNull();
    // The measured average still shows — only the invented band is withheld.
    expect(getByText('82%')).toBeTruthy();
  });
});
