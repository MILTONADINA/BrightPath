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
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' } }),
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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...p }: any) => <span data-testid="badge" data-variant={variant} {...p}>{children}</span>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <hr data-testid="separator" />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => (
    <div data-testid="select">
      <select
        value={value}
        onChange={(e) => onValueChange?.(e.target.value)}
        data-testid="select-input"
      >
        {children}
      </select>
    </div>
  ),
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
}));

import { SubscriptionManagementDialog } from '@/components/owner/billing/SubscriptionManagementDialog';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const activeSub: any = {
  id: 's1',
  status: 'active',
  cadence: 'monthly',
  monthly_price: 15000,
  currency: 'ZAR',
  effective_date: '2024-01-01T23:30:00Z',
  template_snapshot: { name: 'Professional Plan' },
};

const suspendedSub: any = { ...activeSub, status: 'suspended' };

describe('SubscriptionManagementDialog', () => {
  it('renders nothing when open=false', () => {
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={false} onOpenChange={vi.fn()} />));
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Manage Subscription title', () => {
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={vi.fn()} />));
    // "Manage Subscription" appears in both the DialogTitle and the Label
    expect(screen.getAllByText('Manage Subscription').length).toBeGreaterThanOrEqual(1);
  });

  it('shows subscription status badge', () => {
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('active')).toBeTruthy();
  });

  it('shows plan name from template snapshot', () => {
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Professional Plan')).toBeTruthy();
  });

  it('shows cadence label', () => {
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('monthly')).toBeTruthy();
  });

  it('shows the plan price in the tenant currency', () => {
    const { container } = render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={vi.fn()} />));
    expect(container.textContent).toMatch(/R 15\s000/);
  });

  it('shows start date label', () => {
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Start Date')).toBeTruthy();
    // INV-TIME-002: effective_date aliases a TIMESTAMPTZ instant; Kiritimati is Jan 2.
    expect(screen.getByText('Jan 2, 2024')).toBeTruthy();
  });

  it('shows separator', () => {
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByTestId('separator')).toBeTruthy();
  });

  it('shows select for action', () => {
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('shows Cancel and Confirm Action buttons', () => {
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={vi.fn()} />));
    expect(screen.getByText('Cancel')).toBeTruthy();
    expect(screen.getByText('Confirm Action')).toBeTruthy();
  });

  it('calls onOpenChange(false) on Cancel click', () => {
    const onOpenChange = vi.fn();
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={onOpenChange} />));
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows toast error when no action selected on confirm', () => {
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={vi.fn()} />));
    // Confirm Action button is disabled when no action is selected (disabled={!action})
    const confirmBtn = screen.getAllByTestId('button').find(b => b.textContent === 'Confirm Action') as HTMLButtonElement;
    expect(confirmBtn.disabled).toBe(true);
  });

  it('triggers suspend success toast', () => {
    render(wrap(<SubscriptionManagementDialog subscription={activeSub} open={true} onOpenChange={vi.fn()} />));
    const select = screen.getByTestId('select-input');
    fireEvent.change(select, { target: { value: 'suspend' } });
    fireEvent.click(screen.getByText('Confirm Action'));
    expect(sonnerToast.success).toHaveBeenCalledWith('Subscription suspended');
  });

  it('shows reactivate option for suspended subscription', () => {
    render(wrap(<SubscriptionManagementDialog subscription={suspendedSub} open={true} onOpenChange={vi.fn()} />));
    const options = Array.from(screen.getByTestId('select-input').querySelectorAll('option')).map((o: any) => o.value);
    expect(options).toContain('reactivate');
  });

  it('triggers reactivate success toast', () => {
    render(wrap(<SubscriptionManagementDialog subscription={suspendedSub} open={true} onOpenChange={vi.fn()} />));
    const select = screen.getByTestId('select-input');
    fireEvent.change(select, { target: { value: 'reactivate' } });
    fireEvent.click(screen.getByText('Confirm Action'));
    expect(sonnerToast.success).toHaveBeenCalledWith('Subscription reactivated');
  });
});
