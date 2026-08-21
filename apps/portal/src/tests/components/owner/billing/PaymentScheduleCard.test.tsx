import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'owner' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && /^[A-Z]/.test(key)
      ? (props: any) => <svg data-testid={`icon-${key}`} {...props} />
      : val;
  }
  return mocked;
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="card-content" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="card-header" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="card-title" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="card-description" {...p}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...p }: any) => <span data-testid="badge" {...p}>{children}</span>,
}));

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>;
  return { ...actual };
});

import { PaymentScheduleCard } from '@/components/owner/billing/PaymentScheduleCard';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

describe('PaymentScheduleCard', () => {
  it('renders without crashing (no subscription)', () => {
    render(wrap(<PaymentScheduleCard />));
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Payment Schedule heading', () => {
    render(wrap(<PaymentScheduleCard />));
    expect(screen.getByText('Payment Schedule')).toBeTruthy();
  });

  it('shows upcoming billing description', () => {
    render(wrap(<PaymentScheduleCard />));
    expect(screen.getByText(/Upcoming billing dates/i)).toBeTruthy();
  });

  it('shows Current Billing Cycle section', () => {
    render(wrap(<PaymentScheduleCard />));
    expect(screen.getByText('Current Billing Cycle')).toBeTruthy();
  });

  it('shows Active badge', () => {
    render(wrap(<PaymentScheduleCard />));
    expect(screen.getByText('Active')).toBeTruthy();
  });

  it('shows Start Date and Next Billing labels', () => {
    render(wrap(<PaymentScheduleCard />));
    expect(screen.getByText('Start Date')).toBeTruthy();
    expect(screen.getByText('Next Billing')).toBeTruthy();
  });

  it('renders with subscription prop', () => {
    const sub = { id: 's1', monthly_price: 20000, status: 'active', cadence: 'monthly' } as any;
    render(wrap(<PaymentScheduleCard subscription={sub} />));
    expect(screen.getByText('Payment Schedule')).toBeTruthy();
  });

  it('shows Upcoming Payments heading', () => {
    render(wrap(<PaymentScheduleCard />));
    expect(screen.getByText('Upcoming Payments')).toBeTruthy();
  });

  it('renders 6 upcoming billing entries', () => {
    render(wrap(<PaymentScheduleCard />));
    // "Next payment" appears for first, "Scheduled" for rest
    expect(screen.getByText('Next payment')).toBeTruthy();
    const scheduled = screen.getAllByText('Scheduled');
    expect(scheduled.length).toBe(5);
  });

  it('renders currency formatting for default amount', () => {
    render(wrap(<PaymentScheduleCard />));
    // Locale formats as "Ksh" for en-KE in the test environment
    const amounts = screen.getAllByText(/10,000|Ksh|KES/i);
    expect(amounts.length).toBeGreaterThan(0);
  });

  it('shows annual commitment label', () => {
    render(wrap(<PaymentScheduleCard />));
    expect(screen.getByText(/Annual commitment/i)).toBeTruthy();
  });

  it('shows Auto-pay badge for the first upcoming', () => {
    render(wrap(<PaymentScheduleCard />));
    expect(screen.getByText('Auto-pay')).toBeTruthy();
  });
});
