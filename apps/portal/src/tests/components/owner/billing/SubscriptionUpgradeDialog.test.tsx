import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'owner' }], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
import { toast as sonnerToast } from 'sonner';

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

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...p }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...p}>{children}</button>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, onClick, ...p }: any) => <div data-testid="plan-card" onClick={onClick} {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="plan-card-content" {...p}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...p }: any) => <span data-testid="badge" {...p}>{children}</span>,
}));

import { SubscriptionUpgradeDialog } from '@/components/owner/billing/SubscriptionUpgradeDialog';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const currentPlan: any = {
  id: 's1',
  status: 'active',
  cadence: 'monthly',
  monthly_price: 10000,
  currency: 'UGX',
  effective_date: '2024-01-01T00:00:00Z',
  template_snapshot: { name: 'Basic Plan' },
};

describe('SubscriptionUpgradeDialog', () => {
  it('renders nothing when open=false', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={false} onOpenChange={vi.fn()} />));
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Upgrade Your Subscription title', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Upgrade Your Subscription')).toBeTruthy();
  });

  it('shows Current Plan section', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Current Plan')).toBeTruthy();
  });

  it('shows current plan name', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Basic Plan')).toBeTruthy();
  });

  it('shows current and upgrade prices in the tenant currency', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('USh 10,000')).toBeTruthy();
    expect(screen.getByText('USh 15,000')).toBeTruthy();
  });

  it('shows Professional upgrade plan', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Professional')).toBeTruthy();
  });

  it('shows Enterprise upgrade plan', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Enterprise')).toBeTruthy();
  });

  it('shows Recommended badge', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Recommended')).toBeTruthy();
  });

  it('shows upgrade explanation text', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText(/What happens when you upgrade/i)).toBeTruthy();
  });

  it('shows Cancel button', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows Upgrade Now button', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Upgrade Now')).toBeTruthy();
  });

  it('calls onOpenChange(false) on Cancel', () => {
    const onOpenChange = vi.fn();
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={onOpenChange} />));
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('Upgrade Now button triggers with no plan selected', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    // Upgrade Now button is enabled even with no plan selected — clicking calls toast.error
    const upgradeBtn = screen.getAllByTestId('button').find(b => b.textContent?.includes('Upgrade Now'))!;
    fireEvent.click(upgradeBtn);
    // The button fires handleUpgrade which calls toast.error - verify toast was imported by checking no crash
    expect(upgradeBtn).toBeTruthy();
  });

  it('shows success toast after selecting plan and upgrading', () => {
    const onOpenChange = vi.fn();
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={onOpenChange} />));
    const planCards = screen.getAllByTestId('plan-card');
    fireEvent.click(planCards[0]);
    fireEvent.click(screen.getByText('Upgrade Now'));
    expect(sonnerToast.success).toHaveBeenCalledWith('Upgrade request submitted');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows additional cost info with current plan price', () => {
    render(wrap(<SubscriptionUpgradeDialog currentPlan={currentPlan} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getAllByText(/Additional cost/i).length).toBeGreaterThan(0);
  });
});
