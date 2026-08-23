import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { ParentHomeDetailSections } from '@/pages/parent/ParentHomeDetailSections';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const summary = { totalOwed: 310000, totalPaid: 10000, balance: 300000, invoices: [] };

const renderSections = (
  feeCurrency: any,
  academicPerformance: { average: number; grade: string | null; termName?: string } | null = null,
  attendanceSummary: { present: number; absent: number; late: number; rate: number } | null = { present: 1, absent: 0, late: 0, rate: 100 },
) =>
  wrap(
    <ParentHomeDetailSections
      feeSummary={summary as any}
      feeCurrency={feeCurrency}
      academicPerformance={academicPerformance}
      attendanceSummary={attendanceSummary}
      recentCommunications={[] as any}
      upcomingEvents={[] as any}
      effectiveChildId="id1"
      onNavigate={vi.fn()}
    />
  );

describe('ParentHomeDetailSections', () => {
  it('renders the fee breakdown in the tenant currency the server reported', () => {
    const { getAllByText } = renderSections({ kind: 'single', currency: 'USD' });
    expect(getAllByText(/310,000/).length).toBeGreaterThan(0);
    expect(getAllByText(/300,000/).length).toBeGreaterThan(0);
  });

  // Regression: Total Fees / Paid / Balance Due each sum across every owing
  // invoice, and invoices.currency is per row — formatCurrency's "KES" default
  // stamped "KSh" on a cross-currency sum.
  it('refuses to stamp a denomination on cross-currency sums', () => {
    const { getAllByText, queryByText } = renderSections({ kind: 'mixed' });
    expect(getAllByText('Mixed currencies').length).toBe(3);
    expect(queryByText(/KSh/)).toBeNull();
  });

  it('says the currency is unavailable rather than assuming KES', () => {
    const { getAllByText, queryByText } = renderSections({ kind: 'unavailable' });
    expect(getAllByText('Currency unavailable').length).toBe(3);
    expect(queryByText(/KSh/)).toBeNull();
  });

  // INV-CONTRACT-006: the Grade panel shows the school's band, or says it has none.
  it("shows the school's band label beside the term average", () => {
    const { getByText } = renderSections({ kind: 'single', currency: 'KES' }, { average: 82, grade: 'MERIT' });
    expect(getByText('MERIT')).toBeTruthy();
  });

  it('withholds the letter — and says so — when no school scale is available', () => {
    const { getByText } = renderSections(
      { kind: 'single', currency: 'KES' },
      { average: 82, grade: null }
    );
    expect(getByText(/no school grading scale/i)).toBeTruthy();
    expect(getByText('82%')).toBeTruthy();
  });

  // INV-TRUTH-001: a failed read must be visually distinct from a zero register.
  it('renders an unavailable attendance detail instead of a zero-filled summary', () => {
    const { getByText, queryByText } = renderSections({ kind: 'single', currency: 'KES' }, null, null);
    expect(getByText('Attendance could not be loaded')).toBeTruthy();
    expect(queryByText('0%')).toBeNull();
  });
});
