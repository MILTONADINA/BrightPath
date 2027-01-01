import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: unknown, currency: string) =>
    `${currency} ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Number(amount))}`,
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({
      data: {
        items: [
          { id: 'tpl-1', name: 'Professional', pricing: { base_monthly: 5000, currency: 'USD' } },
          { id: 'tpl-2', name: 'Enterprise', pricing: { base_monthly: 15000 } },
          { id: 'tpl-3', name: 'Tunis', currency: 'TND', pricing: { base_monthly_minor: '2250765' } },
        ],
        total: 2,
        hasMore: false,
        nextCursor: null,
      },
    }),
    post: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => (
    <label htmlFor={htmlFor} {...props}>
      {children}
    </label>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, rows, id, ...props }: any) => (
    <textarea
      id={id}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      rows={rows}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select
        value={value}
        onChange={(e) => onValueChange?.(e.target.value)}
        data-testid="select-native"
      >
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children, id }: any) => <div id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>
      {children}
    </span>
  ),
}));

import { UpgradeRequestDialog } from '@/components/settings/UpgradeRequestDialog';
import { backendApi } from '@/lib/backend-api';

const postMock = backendApi.post as unknown as ReturnType<typeof vi.fn>;

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('UpgradeRequestDialog', () => {
  beforeEach(() => {
    postMock.mockClear();
  });
  it('does not render when open is false', () => {
    wrap(<UpgradeRequestDialog open={false} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders when open is true', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Request Plan Upgrade title', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.getByTestId('dialog-title')).toBeTruthy();
    expect(screen.getByText('Request Plan Upgrade')).toBeTruthy();
  });

  it('shows dialog description', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.getByText(/Submit a request to upgrade/)).toBeTruthy();
  });

  it('shows Current Plan label', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.getByText('Current Plan')).toBeTruthy();
  });

  it('shows Free badge when currentPlan is null', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.getByText('Free')).toBeTruthy();
  });

  it('shows plan name when currentPlan has template_snapshot', () => {
    const plan = { id: 'p1', template_snapshot: { name: 'Premium' } } as any;
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={plan} />);
    expect(screen.getByText('Premium')).toBeTruthy();
  });

  it('shows Requested Plan label', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.getByText('Requested Plan (Optional)')).toBeTruthy();
  });

  it('shows Reason for Upgrade label', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.getByText('Reason for Upgrade')).toBeTruthy();
  });

  it('shows Submit Request button', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.getByText('Submit Request')).toBeTruthy();
  });

  it('submit button is disabled when reason is empty', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    const btn = screen.getByText('Submit Request').closest('button')!;
    expect(btn.disabled).toBe(true);
  });

  it('enables submit button when reason is typed', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    const textarea = screen.getByPlaceholderText(/Tell us what features/);
    fireEvent.change(textarea, { target: { value: 'We need more storage' } });
    const btn = screen.getByText('Submit Request').closest('button')!;
    expect(btn.disabled).toBe(false);
  });

  it('shows textarea placeholder', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.getByPlaceholderText(/Tell us what features or capacity you need/)).toBeTruthy();
  });

  it('shows helper text for reason', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.getByText(/Describe your needs/)).toBeTruthy();
  });

  it('shows Custom Plan option in select', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.getByText('Custom Plan')).toBeTruthy();
  });

  it('shows plan selector', () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('shows a retryable plan-list failure instead of a false empty selector', async () => {
    vi.mocked(backendApi.get).mockRejectedValueOnce(new Error('offline'));
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(await screen.findByText('Plan list unavailable')).toBeTruthy();
    expect(screen.getByText('Retry')).toBeTruthy();
    expect(screen.queryByText('No plans available')).toBeNull();
  });

  it('uses each pricing row currency and surfaces an omitted unit as unknown', async () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    expect(await screen.findByText('- USD 5,000/mo')).toBeTruthy();
    expect(screen.getByText('- Currency unavailable')).toBeTruthy();
    expect(document.body.textContent).not.toContain('KES');
  });

  it('POSTs only DTO-whitelisted fields (no organization_id/requested_by/status)', async () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    const textarea = screen.getByPlaceholderText(/Tell us what features/);
    fireEvent.change(textarea, { target: { value: 'We need more storage' } });
    fireEvent.click(screen.getByText('Submit Request').closest('button')!);

    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1));
    const [url, body] = postMock.mock.calls[0];
    expect(url).toBe('/upgrade-requests');
    expect(Object.keys(body).sort()).toEqual([
      'current_plan_id',
      'reason',
      'requested_template_id',
    ]);
    expect(body).not.toHaveProperty('organization_id');
    expect(body).not.toHaveProperty('requested_by');
    expect(body).not.toHaveProperty('status');
    expect(body.reason).toBe('We need more storage');
  });

  it('sends requested_template_id as undefined (not "custom") when Custom Plan chosen', async () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    fireEvent.change(screen.getByTestId('select-native'), { target: { value: 'custom' } });
    const textarea = screen.getByPlaceholderText(/Tell us what features/);
    fireEvent.change(textarea, { target: { value: 'Custom needs' } });
    fireEvent.click(screen.getByText('Submit Request').closest('button')!);

    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1));
    const body = postMock.mock.calls[0][1];
    expect(body.requested_template_id).toBeUndefined();
  });

  it('sends a real template UUID when a concrete plan is selected', async () => {
    wrap(<UpgradeRequestDialog open={true} onOpenChange={vi.fn()} currentPlan={null} />);
    await screen.findByText('- USD 5,000/mo');
    fireEvent.change(screen.getByTestId('select-native'), { target: { value: 'tpl-1' } });
    const textarea = screen.getByPlaceholderText(/Tell us what features/);
    fireEvent.change(textarea, { target: { value: 'Upgrade me' } });
    fireEvent.click(screen.getByText('Submit Request').closest('button')!);

    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1));
    const body = postMock.mock.calls[0][1];
    expect(body.requested_template_id).toBe('tpl-1');
  });

  it('J111: shows a minor-unit TND price with three decimals', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <UpgradeRequestDialog open onOpenChange={vi.fn()} currentPlan={null} />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('option', { name: /TND 2,250\.765\/mo/ })).toBeTruthy();
  });
});
