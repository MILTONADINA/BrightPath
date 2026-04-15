import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [
      { id: 'tpl-1', name: 'Professional', pricing: { base_monthly: 5000 } },
      { id: 'tpl-2', name: 'Enterprise', pricing: { base_monthly: 15000 } },
    ] }),
    post: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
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
      <select value={value} onChange={(e) => onValueChange?.(e.target.value)} data-testid="select-native">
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
  Badge: ({ children, variant, ...props }: any) => <span data-testid="badge" data-variant={variant} {...props}>{children}</span>,
}));

import { UpgradeRequestDialog } from '@/components/settings/UpgradeRequestDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('UpgradeRequestDialog', () => {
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
});
