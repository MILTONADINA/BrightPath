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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'parent' }], hasRole: () => true, isLoading: false }),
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

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal() as Record<string, unknown>;
  return { ...actual };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="card-content" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="card-header" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="card-title" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="card-description" {...p}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...p }: any) => <span data-testid="badge" data-variant={variant} {...p}>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, ...p }: any) => (
    <button data-testid="button" onClick={onClick} data-variant={variant} {...p}>{children}</button>
  ),
}));

import { SubscriptionPlanCard } from '@/components/parents/SubscriptionPlanCard';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

// R57: the REAL shape returned by GET /finance/plan-instances
// (listPlanInstances maps the row to these fields). The prior fixture fed a
// fabricated rich plan (template_snapshot/monthly_price/cadence/effective_date)
// the endpoint never returns — which is exactly why the crash shipped green.
const activePlan = {
  id: 'plan1',
  plan_name: 'Professional Plan',
  status: 'active',
  start_date: '2024-01-01T00:00:00Z',
  end_date: null,
};

const trialPlan = { ...activePlan, status: 'trial', end_date: '2024-03-31T00:00:00Z' };
const suspendedPlan = { ...activePlan, status: 'suspended' };

describe('SubscriptionPlanCard', () => {
  it('renders without crashing', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows the plan name', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('Professional Plan')).toBeTruthy();
  });

  it('falls back to a default name when plan_name is missing', () => {
    render(wrap(<SubscriptionPlanCard plan={{ id: 'p', status: 'active', start_date: null, end_date: null }} />));
    expect(screen.getByText('Subscription Plan')).toBeTruthy();
  });

  it('shows Current subscription plan description', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('Current subscription plan')).toBeTruthy();
  });

  it('shows status badge', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('active')).toBeTruthy();
  });

  it('shows trial status badge', () => {
    render(wrap(<SubscriptionPlanCard plan={trialPlan} />));
    const badge = screen.getByText('trial');
    expect(badge.getAttribute('data-variant')).toBe('secondary');
  });

  it('shows suspended status badge as destructive', () => {
    render(wrap(<SubscriptionPlanCard plan={suspendedPlan} />));
    const badge = screen.getByText('suspended');
    expect(badge.getAttribute('data-variant')).toBe('destructive');
  });

  // start_date is plan_instances.started_at (@db.Timestamptz(6)) — a real
  // instant, not a calendar date (listPlanInstances maps started_at ->
  // start_date). So the card renders it in the VIEWER's zone, and the expected
  // string only exists relative to a zone: '2024-01-01T00:00:00Z' really is the
  // evening of 31 Dec in Chicago. The old bare `/Jan 01, 2024/` silently
  // assumed the runner sat at or east of UTC.
  it('shows Started date label + the start_date in the viewer local zone', () => {
    const previousTimezone = process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    try {
      process.env.TZ = 'Africa/Nairobi'; // UTC+3 -> 01 Jan 2024, 03:00
      const nairobi = render(wrap(<SubscriptionPlanCard plan={activePlan} />));
      expect(nairobi.getByText('Started:')).toBeTruthy();
      expect(nairobi.getByText('Jan 01, 2024')).toBeTruthy();
      nairobi.unmount();

      process.env.TZ = 'America/Chicago'; // UTC-6 -> 31 Dec 2023, 18:00
      const chicago = render(wrap(<SubscriptionPlanCard plan={activePlan} />));
      expect(chicago.getByText('Dec 31, 2023')).toBeTruthy();
    } finally {
      process.env.TZ = previousTimezone;
    }
  });

  it('shows end date when set', () => {
    render(wrap(<SubscriptionPlanCard plan={trialPlan} />));
    expect(screen.getByText('Ends:')).toBeTruthy();
  });

  it('does not show end date when null', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.queryByText('Ends:')).toBeNull();
  });

  // R57 regression: a missing start_date must render an em-dash, NOT crash
  // (the prior card called format(new Date(undefined)) -> "Invalid time value").
  it('renders an em-dash and does NOT crash when start_date is missing', () => {
    render(wrap(<SubscriptionPlanCard plan={{ id: 'p', plan_name: 'X', status: 'active', start_date: null, end_date: null }} />));
    expect(screen.getByText('Started:')).toBeTruthy();
    expect(screen.getByText('—')).toBeTruthy();
  });

  it('shows View Plan Details button', () => {
    render(wrap(<SubscriptionPlanCard plan={activePlan} />));
    expect(screen.getByText('View Plan Details')).toBeTruthy();
  });
});
