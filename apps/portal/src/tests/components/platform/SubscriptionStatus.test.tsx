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

vi.mock('@/hooks/useSubscriptionForm', () => ({
  useSubscriptionForm: vi.fn(),
}));

vi.mock('@/components/platform/AddonFormDialog', () => ({
  AddonFormDialog: ({ open }: any) => open ? <div data-testid="addon-form-dialog">Addon Dialog</div> : null,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <h2 data-testid="dialog-title" {...props}>{children}</h2>,
  DialogDescription: ({ children, ...props }: any) => <p {...props}>{children}</p>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, placeholder, ...props }: any) => (
    <input id={id} value={value ?? ''} onChange={onChange} type={type} placeholder={placeholder}
      data-testid={`input-${id}`} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, ...props }: any) => (
    <textarea id={id} value={value ?? ''} onChange={onChange} placeholder={placeholder}
      data-testid={`textarea-${id}`} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: () => null,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
}));

import { PlanFormDialog } from '@/components/platform/SubscriptionStatus';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultFormData = {
  name: '',
  description: '',
  tier: 'starter',
  base_price: '',
  currency: 'KES',
  billing_cycle: 'monthly',
  max_institutions: '',
  max_students: '',
  max_staff: '',
  max_storage_gb: '',
  base_countries: 'KE',
  pricing_tiers: '[]',
};

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  title: 'Create Subscription Plan',
  description: 'Define a new subscription plan',
  formData: defaultFormData,
  onFormDataChange: vi.fn(),
  onSubmit: vi.fn(),
  isPending: false,
  submitLabel: 'Create Plan',
  pendingLabel: 'Creating...',
};

describe('PlanFormDialog (SubscriptionStatus)', () => {
  it('renders nothing when closed', () => {
    wrap(<PlanFormDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<PlanFormDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows correct title', () => {
    wrap(<PlanFormDialog {...defaultProps} />);
    expect(screen.getByText('Create Subscription Plan')).toBeTruthy();
  });

  it('shows correct description', () => {
    wrap(<PlanFormDialog {...defaultProps} />);
    expect(screen.getByText('Define a new subscription plan')).toBeTruthy();
  });

  it('renders plan name input', () => {
    wrap(<PlanFormDialog {...defaultProps} />);
    expect(screen.getByTestId('input-name')).toBeTruthy();
  });

  it('renders base price input', () => {
    wrap(<PlanFormDialog {...defaultProps} />);
    expect(screen.getByTestId('input-base_price')).toBeTruthy();
  });

  it('renders max institutions input', () => {
    wrap(<PlanFormDialog {...defaultProps} />);
    expect(screen.getByTestId('input-max_institutions')).toBeTruthy();
  });

  it('renders max students input', () => {
    wrap(<PlanFormDialog {...defaultProps} />);
    expect(screen.getByTestId('input-max_students')).toBeTruthy();
  });

  it('shows submit label', () => {
    wrap(<PlanFormDialog {...defaultProps} />);
    expect(screen.getByText('Create Plan')).toBeTruthy();
  });

  it('shows pending label when isPending', () => {
    wrap(<PlanFormDialog {...defaultProps} isPending={true} />);
    expect(screen.getByText('Creating...')).toBeTruthy();
  });

  it('disables submit button when isPending', () => {
    wrap(<PlanFormDialog {...defaultProps} isPending={true} />);
    const buttons = screen.getAllByRole('button');
    const submitBtn = buttons.find(b => b.textContent === 'Creating...');
    expect(submitBtn?.getAttribute('disabled')).toBeDefined();
  });

  it('calls onSubmit when submit button clicked', () => {
    const onSubmit = vi.fn();
    wrap(<PlanFormDialog {...defaultProps} onSubmit={onSubmit} />);
    screen.getByText('Create Plan').click();
    expect(onSubmit).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<PlanFormDialog {...defaultProps} onOpenChange={onOpenChange} />);
    screen.getByText('Cancel').click();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('calls onFormDataChange when name input changes', () => {
    const onFormDataChange = vi.fn();
    wrap(<PlanFormDialog {...defaultProps} onFormDataChange={onFormDataChange} />);
    fireEvent.change(screen.getByTestId('input-name'), { target: { value: 'Pro Plan' } });
    expect(onFormDataChange).toHaveBeenCalled();
  });

  it('uses idPrefix when provided', () => {
    wrap(<PlanFormDialog {...defaultProps} idPrefix="edit" />);
    expect(screen.getByTestId('input-edit-name')).toBeTruthy();
  });

  it('shows Cancel button', () => {
    wrap(<PlanFormDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });
});
